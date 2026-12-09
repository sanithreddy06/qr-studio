import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

type Usage = typeof import("@/lib/server/usage");

const tmp = mkdtempSync(path.join(tmpdir(), "qr-studio-usage-"));

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterAll(() => {
  vi.unstubAllEnvs();
  rmSync(tmp, { recursive: true, force: true });
});

async function fresh(): Promise<Usage> {
  vi.resetModules();
  return import("@/lib/server/usage");
}

describe("usage payload validation", () => {
  let usage: Usage;
  beforeAll(async () => {
    usage = await fresh();
  });

  it("accepts known events, known QR types and sane counts", () => {
    expect(usage.parseUsage({ event: "download", type: "wifi" })).toEqual({
      ok: true,
      event: "download",
      qrType: "wifi",
      count: 1,
    });
    expect(usage.parseUsage({ event: "bulk", type: "url", count: 250 })).toMatchObject({ ok: true, count: 250 });
    expect(usage.parseUsage({ event: "copy" })).toMatchObject({ ok: true, qrType: "" });
  });

  it("rejects anything else", () => {
    for (const body of [
      {},
      { event: "hack" },
      { event: "toString" },
      { event: "download", type: "<script>" },
      { event: "download", type: "constructor" },
      { event: "download", count: 0 },
      { event: "download", count: 1.5 },
      { event: "bulk", count: 5000 },
      { event: "download", count: "3" },
      // The server counts dynamic creations itself.
      { event: "dynamic", type: "url" },
    ]) {
      expect(usage.parseUsage(body as Record<string, unknown>)).toEqual({ ok: false });
    }
  });

  it("buckets days in India time", () => {
    expect(usage.usageDay(new Date("2026-12-08T19:00:00Z"))).toBe("2026-12-09");
    expect(usage.usageDay(new Date("2026-12-08T18:00:00Z"))).toBe("2026-12-08");
  });
});

describe("stats key", () => {
  it("is disabled without a long enough key", async () => {
    vi.stubEnv("STATS_KEY", "");
    const usage = await fresh();
    expect(usage.statsKeyMatches("")).toBe(false);
    expect(usage.statsKeyMatches(undefined)).toBe(false);
    vi.stubEnv("STATS_KEY", "short");
    expect(usage.statsKeyMatches("short")).toBe(false);
  });

  it("matches only the exact key", async () => {
    vi.stubEnv("STATS_KEY", "a-very-long-private-key-123");
    const usage = await fresh();
    expect(usage.statsKeyMatches("a-very-long-private-key-123")).toBe(true);
    expect(usage.statsKeyMatches("a-very-long-private-key-12")).toBe(false);
    expect(usage.statsKeyMatches(["a-very-long-private-key-123"])).toBe(false);
  });
});

describe("usage counters", () => {
  let usage: Usage;
  beforeAll(async () => {
    vi.stubEnv("TURSO_DATABASE_URL", `file:${path.join(tmp, "usage.db")}`);
    vi.stubEnv("TURSO_AUTH_TOKEN", "");
    vi.stubEnv("VERCEL", "");
    usage = await fresh();
  });

  it("starts at zero", async () => {
    const s = await usage.usageSummary();
    expect(s).toMatchObject({ total: 0, today: 0, last7: 0, last30: 0, since: null, byEvent: [], byType: [] });
    expect(s.daily).toHaveLength(30);
    expect(s.daily.at(-1)!.day).toBe(usage.usageDay());
  });

  it("adds up concurrent events, bulk counts and breakdowns", async () => {
    await Promise.all([
      ...Array.from({ length: 10 }, () => usage.recordUsage("download", "wifi")),
      usage.recordUsage("bulk", "url", 50),
      usage.recordUsage("copy", "url"),
      usage.recordUsage("dynamic", "url"),
    ]);
    const s = await usage.usageSummary();
    expect(s).toMatchObject({ total: 62, today: 62, last7: 62, last30: 62, since: usage.usageDay() });
    expect(s.byEvent[0]).toEqual({ event: "bulk", label: "Bulk generator codes", count: 50 });
    expect(s.byType.map((t) => [t.type, t.count])).toEqual([
      ["url", 52],
      ["wifi", 10],
    ]);
    expect(s.daily.at(-1)!.count).toBe(62);
  });

  it("never throws when the database is unreachable", async () => {
    vi.stubEnv("TURSO_DATABASE_URL", "http://127.0.0.1:1");
    const offline = await fresh();
    await expect(offline.recordUsage("download", "url")).resolves.toBeUndefined();
  });
});
