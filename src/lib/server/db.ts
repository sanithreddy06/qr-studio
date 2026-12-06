import "server-only";

import { createClient, type Client, type InStatement, type ResultSet } from "@libsql/client";
import { databaseConfig } from "./env";
import { migrationStatements } from "./schema.mjs";

/** Thrown when the database is not configured or cannot be reached. Maps to HTTP 503. */
export class ServiceUnavailableError extends Error {}

let cached: { key: string; client: Client; ready: Promise<void> | null } | null = null;

function connection() {
  const config = databaseConfig();
  if (!config) throw new ServiceUnavailableError("Dynamic QR codes aren't configured on this deployment.");
  const key = `${config.url}\n${config.authToken ?? ""}`;
  if (cached?.key !== key) {
    cached?.client.close();
    cached = {
      key,
      client: createClient({ url: config.url, authToken: config.authToken, intMode: "number" }),
      ready: null,
    };
  }
  return cached;
}

/**
 * Logs a database failure without leaking anything sensitive. The auth token
 * travels in a header and never appears in libSQL error messages, but the
 * message is still truncated and the URL is never logged.
 */
function report(context: string, err: unknown) {
  const e = err as { code?: string; rawCode?: number; status?: number; message?: string };
  const detail = [e?.code, e?.rawCode, e?.status].filter((v) => v !== undefined).join(" ");
  console.error(`[db:${context}]`, detail || "error", String(e?.message ?? err).slice(0, 200));
}

const unavailable = () =>
  new ServiceUnavailableError("The dynamic QR service is temporarily unavailable. Please try again shortly.");

/**
 * Ensures the schema exists, once per server instance. The statements are
 * idempotent (CREATE … IF NOT EXISTS, INSERT OR IGNORE) and run in a single
 * write transaction, so concurrent cold starts are safe and existing data is
 * never touched. A failure is not cached, so the next request retries.
 */
async function ready(): Promise<Client> {
  const conn = connection();
  conn.ready ??= conn.client
    .batch(migrationStatements(), "write")
    .then(() => undefined)
    .catch((err) => {
      if (cached === conn) conn.ready = null;
      report("migrate", err);
      throw unavailable();
    });
  await conn.ready;
  return conn.client;
}

/** Runs one parameterised statement. Any database failure becomes a ServiceUnavailableError. */
export async function execute(statement: InStatement, context = "query"): Promise<ResultSet> {
  const client = await ready();
  try {
    return await client.execute(statement);
  } catch (err) {
    report(context, err);
    throw unavailable();
  }
}
