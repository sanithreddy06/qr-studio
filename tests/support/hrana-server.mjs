// A small Hrana-over-HTTP (v2, JSON) server backed by a local SQLite file.
//
// It speaks the same wire protocol as Turso and `turso dev`, so the app's
// real @libsql/client code path (HTTP, auth header, batches, transactions)
// can be tested offline. It is a test fixture, not a production server.
//
//   node tests/support/hrana-server.mjs --port 8089 --db /tmp/qr.db --token secret
//
// With --token, every request must send `Authorization: Bearer <token>`,
// otherwise it gets 401, as Turso does for an invalid token.

import http from "node:http";
import { parseArgs } from "node:util";
import Database from "libsql";

const { values } = parseArgs({
  options: {
    port: { type: "string", default: "8089" },
    db: { type: "string", default: ":memory:" },
    token: { type: "string" },
  },
});

const streams = new Map(); // baton -> { db, sqls }
let batonCounter = 0;

function openStream() {
  const db = new Database(values.db);
  db.exec("PRAGMA busy_timeout = 5000");
  return { db, sqls: new Map() };
}

function toValue(v) {
  if (v === null || v === undefined) return { type: "null" };
  if (typeof v === "bigint") return { type: "integer", value: v.toString() };
  if (typeof v === "number")
    return Number.isInteger(v) ? { type: "integer", value: String(v) } : { type: "float", value: v };
  if (typeof v === "string") return { type: "text", value: v };
  if (Buffer.isBuffer(v) || v instanceof Uint8Array) return { type: "blob", base64: Buffer.from(v).toString("base64") };
  return { type: "text", value: String(v) };
}

function fromValue(v) {
  switch (v.type) {
    case "null":
      return null;
    case "integer":
      return BigInt(v.value);
    case "float":
      return Number(v.value);
    case "text":
      return v.value;
    case "blob":
      return Buffer.from(v.base64, "base64");
    default:
      throw new Error(`Unknown value type ${v.type}`);
  }
}

function runStmt(stream, stmt) {
  const sql = stmt.sql ?? stream.sqls.get(stmt.sql_id);
  if (sql === undefined) throw new Error("SQL text missing");
  const prepared = stream.db.prepare(sql);
  prepared.safeIntegers(true);
  let params;
  if (stmt.named_args?.length) {
    params = {};
    for (const { name, value } of stmt.named_args) params[name.replace(/^[:@$]/, "")] = fromValue(value);
  } else {
    params = (stmt.args ?? []).map(fromValue);
  }
  const bind = Array.isArray(params) ? params : [params];
  if (prepared.reader) {
    prepared.raw(true);
    const rows = prepared.all(...bind);
    const cols = prepared.columns().map((c) => ({ name: c.name, decltype: c.type ?? null }));
    return {
      cols,
      rows: stmt.want_rows === false ? [] : rows.map((r) => r.map(toValue)),
      affected_row_count: Number(stream.db.prepare("SELECT changes()").raw(true).get()[0]),
      last_insert_rowid: null,
    };
  }
  const info = prepared.run(...bind);
  return {
    cols: [],
    rows: [],
    affected_row_count: Number(info.changes),
    last_insert_rowid: info.lastInsertRowid != null ? String(info.lastInsertRowid) : null,
  };
}

function evalCond(cond, results, errors, stream) {
  if (!cond) return true;
  switch (cond.type) {
    case "ok":
      return results[cond.step] != null;
    case "error":
      return errors[cond.step] != null;
    case "not":
      return !evalCond(cond.cond, results, errors, stream);
    case "and":
      return cond.conds.every((c) => evalCond(c, results, errors, stream));
    case "or":
      return cond.conds.some((c) => evalCond(c, results, errors, stream));
    case "is_autocommit":
      return !stream.db.inTransaction;
    default:
      throw new Error(`Unknown condition ${cond.type}`);
  }
}

const sqlError = (err) => ({ message: String(err.message ?? err), code: err.code ?? "SQLITE_ERROR" });

function handleRequest(stream, req) {
  switch (req.type) {
    case "execute":
      return { type: "execute", result: runStmt(stream, req.stmt) };
    case "batch": {
      const results = [];
      const errors = [];
      req.batch.steps.forEach((step, i) => {
        if (!evalCond(step.condition, results, errors, stream)) {
          results[i] = null;
          errors[i] = null;
          return;
        }
        try {
          results[i] = runStmt(stream, step.stmt);
          errors[i] = null;
        } catch (err) {
          results[i] = null;
          errors[i] = sqlError(err);
        }
      });
      return { type: "batch", result: { step_results: results, step_errors: errors } };
    }
    case "sequence":
      stream.db.exec(req.sql ?? stream.sqls.get(req.sql_id));
      return { type: "sequence" };
    case "store_sql":
      stream.sqls.set(req.sql_id, req.sql);
      return { type: "store_sql" };
    case "close_sql":
      stream.sqls.delete(req.sql_id);
      return { type: "close_sql" };
    case "get_autocommit":
      return { type: "get_autocommit", is_autocommit: !stream.db.inTransaction };
    case "close":
      return { type: "close" };
    default:
      throw new Error(`Unsupported request ${req.type}`);
  }
}

const server = http.createServer(async (req, res) => {
  const send = (status, body) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  };
  // Readiness probe, open like a load balancer health check. It reveals nothing.
  if (req.method === "GET" && req.url === "/health") return send(200, {});
  if (values.token && req.headers.authorization !== `Bearer ${values.token}`) {
    return send(401, { error: "Unauthorized" });
  }
  if (req.method === "GET" && req.url === "/v2") return send(200, {});
  if (req.method !== "POST" || req.url !== "/v2/pipeline") return send(404, { error: "Not found" });

  let body = "";
  for await (const chunk of req) body += chunk;
  const { baton, requests } = JSON.parse(body);

  let key = baton;
  let stream = baton ? streams.get(baton) : undefined;
  if (baton && !stream) return send(400, { error: "Invalid baton" });
  if (!stream) {
    stream = openStream();
    key = `b${++batonCounter}`;
  }

  let closed = false;
  const results = requests.map((r) => {
    try {
      const response = handleRequest(stream, r);
      if (r.type === "close") closed = true;
      return { type: "ok", response };
    } catch (err) {
      return { type: "error", error: sqlError(err) };
    }
  });

  if (closed) {
    streams.delete(key);
    stream.db.close();
  } else {
    streams.set(key, stream);
  }
  send(200, { baton: closed ? null : key, base_url: null, results });
});

server.listen(Number(values.port), "127.0.0.1", () => {
  console.log(`hrana test server on http://127.0.0.1:${values.port} (${values.db})`);
});
