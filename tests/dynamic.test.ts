import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createClient } from "@libsql/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

type Dynamic = typeof import("@/lib/server/dynamic");
type Env = typeof import("@/lib/server/env");

const tmp = mkdtempSync(path.join(tmpdir(), "qr-studio-db-"));
const SERVER = path.resolve(__dirname, "support/hrana-server.mjs");
const PORT = 18000 + Math.floor(Math.random() * 1000);
const TOKEN = "test-token-" + Math.random().toString(36).slice(2);

/**
 * Re-imports the server modules from scratch, which is what a new serverless
 * invocation on a fresh instance does: new module state, new client, nothing
 * shared in memory with the previous one.
 */
async function freshInstance(): Promise<Dynamic> {
  vi.resetModules();
  return import("@/lib/server/dynamic");
}

function useDatabase(url: string, authToken?: string) {
  vi.stubEnv("TURSO_DATABASE_URL", url);
  vi.stubEnv("TURSO_AUTH_TOKEN", authToken ?? "");
  vi.stubEnv("VERCEL", "");
}

let server: ChildProcess | null = null;

async function startServer(db: string) {
  server = spawn(process.execPath, [SERVER, "--port", String(PORT), "--db", db, "--token", TOKEN], { stdio: "pipe" });
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/health`);
      if (res.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("test server did not start");
}

async function stopServer() {
  if (!server) return;
  const exited = new Promise((r) => server!.once("exit", r));
  server.kill();
  await exited;
  server = null;
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterAll(async () => {
  vi.unstubAllEnvs();
  await stopServer();
  rmSync(tmp, { recursive: true, force: true });
});

describe("database configuration", () => {
  let env: Env;
  beforeEach(async () => {
    vi.resetModules();
    env = await import("@/lib/server/env");
  });

  it("requires a URL", () => {
    vi.stubEnv("TURSO_DATABASE_URL", "");
    expect(env.databaseConfig()).toBeNull();
    expect(env.isDynamicConfigured()).toBe(false);
  });

  it("requires an auth token for remote Turso URLs", () => {
    useDatabase("libsql://qr-studio-sanith.turso.io");
    expect(env.databaseConfig()).toBeNull();
    useDatabase("libsql://qr-studio-sanith.turso.io", "eyJ.token");
    expect(env.databaseConfig()).toEqual({ url: "libsql://qr-studio-sanith.turso.io", authToken: "eyJ.token" });
  });

  it("allows local development URLs", () => {
    useDatabase("http://127.0.0.1:8080");
    expect(env.databaseConfig()).not.toBeNull();
    useDatabase("file:local.db");
    expect(env.databaseConfig()).toEqual({ url: "file:local.db" });
  });

  it("refuses plain http to remote hosts, unknown schemes and local files on Vercel", () => {
    useDatabase("http://db.example.com", "token");
    expect(env.databaseConfig()).toBeNull();
    useDatabase("postgres://db.example.com", "token");
    expect(env.databaseConfig()).toBeNull();
    useDatabase("not a url", "token");
    expect(env.databaseConfig()).toBeNull();
    useDatabase("file:local.db");
    vi.stubEnv("VERCEL", "1");
    expect(env.databaseConfig()).toBeNull();
  });
});

/** The full lifecycle, run against an embedded file and against the HTTP protocol Turso uses. */
function lifecycleSuite(name: string, setup: () => Promise<string>, auth?: () => string) {
  describe(`dynamic links over ${name}`, () => {
    let dyn: Dynamic;
    beforeAll(async () => {
      const url = await setup();
      useDatabase(url, auth?.());
      dyn = await freshInstance();
    });

    it("creates a link with a short slug and a one-time token, storing only the hash", async () => {
      const { link, token } = await dyn.createLink("https://example.com/menu", "Café menu");
      expect(link.slug).toMatch(/^[A-Za-z0-9]{8}$/);
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(link).toMatchObject({ destination: "https://example.com/menu", title: "Café menu", disabled: false });
      expect(link.scanCount).toBe(0);
      expect(link).not.toHaveProperty("token_hash");
      expect(Date.parse(link.createdAt)).not.toBeNaN();
    });

    it("authorises management only with the right token", async () => {
      const a = await dyn.createLink("https://example.com/a", "");
      const b = await dyn.createLink("https://example.com/b", "");
      expect(await dyn.getAuthorizedLink(a.link.slug, a.token)).toMatchObject({ slug: a.link.slug });
      expect(await dyn.getAuthorizedLink(a.link.slug, b.token)).toBeNull();
      expect(await dyn.getAuthorizedLink(a.link.slug, "x".repeat(43))).toBeNull();
      expect(await dyn.getAuthorizedLink("nosuchcode", a.token)).toBeNull();
      expect(await dyn.getAuthorizedLink("a'; DROP TABLE dynamic_links; --", a.token)).toBeNull();
    });

    it("edits, pauses, resumes and deletes", async () => {
      const { link, token } = await dyn.createLink("https://example.com/old", "Old");
      const edited = await dyn.updateLink(link.slug, token, { destination: "https://example.com/new", title: "New" });
      expect(edited).toMatchObject({ destination: "https://example.com/new", title: "New", disabled: false });
      expect(edited!.updatedAt >= link.updatedAt).toBe(true);
      expect(await dyn.resolveScan(link.slug)).toEqual({ destination: "https://example.com/new", disabled: false });

      expect((await dyn.updateLink(link.slug, token, { disabled: true }))!.disabled).toBe(true);
      expect(await dyn.resolveScan(link.slug)).toEqual({ destination: "https://example.com/new", disabled: true });
      expect((await dyn.updateLink(link.slug, token, { disabled: false }))!.disabled).toBe(false);

      expect(await dyn.deleteLink(link.slug, token)).toBe(true);
      expect(await dyn.resolveScan(link.slug)).toBeNull();
      expect(await dyn.getAuthorizedLink(link.slug, token)).toBeNull();
      expect(await dyn.deleteLink(link.slug, token)).toBe(false);
    });

    it("never writes to a record without its token", async () => {
      const a = await dyn.createLink("https://example.com/a", "A");
      const b = await dyn.createLink("https://example.com/b", "B");
      expect(await dyn.updateLink(a.link.slug, b.token, { destination: "https://evil.example" })).toBeNull();
      expect(await dyn.deleteLink(a.link.slug, b.token)).toBe(false);
      expect(await dyn.getAuthorizedLink(a.link.slug, a.token)).toMatchObject({ destination: "https://example.com/a" });
    });

    it("counts concurrent scans exactly", async () => {
      const { link, token } = await dyn.createLink("https://example.com/busy", "");
      await Promise.all(Array.from({ length: 40 }, () => dyn.resolveScan(link.slug)));
      const after = await dyn.getAuthorizedLink(link.slug, token);
      expect(after!.scanCount).toBe(40);
      expect(after!.lastScannedAt).not.toBeNull();
    });

    it("rate limits per bucket and counts concurrent hits exactly", async () => {
      const key = "k" + Math.random().toString(36).slice(2);
      const results = await Promise.all(Array.from({ length: 8 }, () => dyn.rateLimit("test", key, 5, 3600)));
      expect(results.filter(Boolean)).toHaveLength(5);
      // A new instance has no memory of the hits, so the database alone must enforce the limit.
      const other = await freshInstance();
      expect(await other.rateLimit("test", key, 5, 3600)).toBe(false);
      expect(await other.rateLimit("test", key + "-other", 5, 3600)).toBe(true);
      dyn = other;
    });

    it("keeps data between separate instances", async () => {
      const { link, token } = await dyn.createLink("https://example.com/persist", "Persist");
      await dyn.resolveScan(link.slug);
      const next = await freshInstance();
      const loaded = await next.getAuthorizedLink(link.slug, token);
      expect(loaded).toMatchObject({ destination: "https://example.com/persist", scanCount: 1 });
      dyn = next;
    });

    it("re-running the migration keeps existing data", async () => {
      const { link, token } = await dyn.createLink("https://example.com/keep", "");
      const { migrationStatements } = await import("@/lib/server/schema.mjs");
      const client = createClient({ url: process.env.TURSO_DATABASE_URL!, authToken: auth?.() });
      await client.batch(migrationStatements(), "write");
      await client.batch(migrationStatements(), "write");
      const versions = await client.execute("SELECT version FROM schema_migrations");
      client.close();
      expect(versions.rows.map((r) => Number(r.version))).toEqual([1, 2]);
      expect(await dyn.getAuthorizedLink(link.slug, token)).not.toBeNull();
    });

    it("rejects rows that break the schema's rules", async () => {
      const client = createClient({ url: process.env.TURSO_DATABASE_URL!, authToken: auth?.() });
      const now = new Date().toISOString();
      const insert = (slug: string, destination: string, hash = "a".repeat(64)) =>
        client.execute({
          sql: "INSERT INTO dynamic_links (slug, destination, token_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
          args: [slug, destination, hash, now, now],
        });
      await expect(insert("bad slug!", "https://example.com")).rejects.toThrow();
      await expect(insert("goodslug1", "javascript:alert(1)")).rejects.toThrow();
      await expect(insert("goodslug2", "https://example.com", "not-a-hash")).rejects.toThrow();
      await insert("goodslug3", "https://example.com");
      await expect(insert("goodslug3", "https://example.com")).rejects.toThrow();
      client.close();
    });
  });
}

lifecycleSuite("an embedded SQLite file", async () => `file:${path.join(tmp, "embedded.db")}`);

lifecycleSuite(
  "HTTP (the Turso wire protocol)",
  async () => {
    await startServer(path.join(tmp, "remote.db"));
    return `http://127.0.0.1:${PORT}`;
  },
  () => TOKEN,
);

describe("failures", () => {
  it("reports a wrong auth token as unavailable, without leaking it", async () => {
    if (!server) await startServer(path.join(tmp, "remote.db"));
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    useDatabase(`http://127.0.0.1:${PORT}`, "wrong-token-value");
    const dyn = await freshInstance();
    await expect(dyn.createLink("https://example.com", "")).rejects.toBeInstanceOf(dyn.ServiceUnavailableError);
    await expect(dyn.resolveScan("abcdefgh")).rejects.toBeInstanceOf(dyn.ServiceUnavailableError);
    const logged = JSON.stringify(errors.mock.calls);
    expect(logged).toContain("401");
    expect(logged).not.toContain("wrong-token-value");
  });

  it("survives an outage and recovers when the database returns", async () => {
    const db = path.join(tmp, "outage.db");
    await stopServer();
    await startServer(db);
    useDatabase(`http://127.0.0.1:${PORT}`, TOKEN);
    const dyn = await freshInstance();
    const { link, token } = await dyn.createLink("https://example.com/outage", "");

    await stopServer();
    await expect(dyn.resolveScan(link.slug)).rejects.toBeInstanceOf(dyn.ServiceUnavailableError);
    await expect(dyn.getAuthorizedLink(link.slug, token)).rejects.toBeInstanceOf(dyn.ServiceUnavailableError);
    // The limiter fails open (its in-memory window still applies) rather than blocking everyone.
    expect(await dyn.rateLimit("outage", "k", 5, 60)).toBe(true);

    await startServer(db);
    expect(await dyn.resolveScan(link.slug)).toEqual({ destination: "https://example.com/outage", disabled: false });
  });

  it("is unavailable, not crashing, when nothing is configured", async () => {
    vi.stubEnv("TURSO_DATABASE_URL", "");
    const dyn = await freshInstance();
    await expect(dyn.createLink("https://example.com", "")).rejects.toBeInstanceOf(dyn.ServiceUnavailableError);
  });

  it("retries the schema setup after a failed cold start", async () => {
    await stopServer();
    useDatabase(`http://127.0.0.1:${PORT}`, TOKEN);
    const dyn = await freshInstance();
    await expect(dyn.createLink("https://example.com", "")).rejects.toBeInstanceOf(dyn.ServiceUnavailableError);
    await startServer(path.join(tmp, "late.db"));
    await expect(dyn.createLink("https://example.com/late", "")).resolves.toHaveProperty("token");
  });
});
