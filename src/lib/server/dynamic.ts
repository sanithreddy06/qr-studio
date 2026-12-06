import "server-only";

import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { checkRedirectDestination } from "@/lib/security/url";
import { execute, ServiceUnavailableError } from "./db";
import { rateLimitSecret, siteHosts } from "./env";

export { ServiceUnavailableError };

export const SLUG_PATTERN = /^[A-Za-z0-9]{6,12}$/;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const ALPHABET = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no look-alikes

export function generateSlug(length = 8): string {
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function tokenMatches(token: string, expectedHash: string): boolean {
  if (!TOKEN_PATTERN.test(token) || !/^[0-9a-f]{64}$/.test(expectedHash)) return false;
  const a = Buffer.from(hashToken(token), "hex");
  const b = Buffer.from(expectedHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function validateDestination(input: unknown) {
  return checkRedirectDestination(String(input ?? ""), { selfHosts: siteHosts() });
}

export function cleanTitle(input: unknown): string {
  return String(input ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 80);
}

export interface DynamicLink {
  slug: string;
  destination: string;
  title: string;
  disabled: boolean;
  scanCount: number;
  lastScannedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface Row {
  slug: string;
  destination: string;
  title: string;
  disabled: number;
  scan_count: number;
  last_scanned_at: string | null;
  created_at: string;
  updated_at: string;
  token_hash: string;
}

const COLUMNS = "slug, destination, title, disabled, scan_count, last_scanned_at, created_at, updated_at, token_hash";

function toPublic(row: Row): DynamicLink {
  return {
    slug: String(row.slug),
    destination: String(row.destination),
    title: String(row.title),
    disabled: Number(row.disabled) === 1,
    scanCount: Number(row.scan_count),
    lastScannedAt: row.last_scanned_at == null ? null : String(row.last_scanned_at),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function firstRow(rows: unknown[]): Row | null {
  return (rows[0] as unknown as Row | undefined) ?? null;
}

export async function createLink(destination: string, title: string) {
  const token = generateToken();
  const tokenHash = hashToken(token);
  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = generateSlug(attempt < 3 ? 8 : 10);
    const now = new Date().toISOString();
    // ON CONFLICT DO NOTHING turns a slug collision into "no row returned", so we just retry.
    const result = await execute(
      {
        sql: `INSERT INTO dynamic_links (slug, destination, title, token_hash, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?)
              ON CONFLICT (slug) DO NOTHING
              RETURNING ${COLUMNS}`,
        args: [slug, destination, title, tokenHash, now, now],
      },
      "create",
    );
    const row = firstRow(result.rows);
    if (row) return { link: toPublic(row), token };
  }
  throw new Error("Couldn't allocate a short link. Please try again.");
}

/** Loads a link and verifies the management token. Returns null on any mismatch. */
export async function getAuthorizedLink(slug: string, token: string): Promise<DynamicLink | null> {
  if (!SLUG_PATTERN.test(slug) || !TOKEN_PATTERN.test(token)) return null;
  const result = await execute({ sql: `SELECT ${COLUMNS} FROM dynamic_links WHERE slug = ?`, args: [slug] }, "get");
  const row = firstRow(result.rows);
  if (!row || !tokenMatches(token, String(row.token_hash))) return null;
  return toPublic(row);
}

/**
 * Updates a link. The token hash is part of the WHERE clause as well, so a
 * write can only ever touch the record the caller holds the token for, even
 * if the token were rotated between the check and the write. Returns null if
 * no such record exists (any more).
 */
export async function updateLink(
  slug: string,
  token: string,
  patch: { destination?: string; title?: string; disabled?: boolean },
): Promise<DynamicLink | null> {
  const sets: string[] = [];
  const args: (string | number)[] = [];
  if (patch.destination !== undefined) {
    sets.push("destination = ?");
    args.push(patch.destination);
  }
  if (patch.title !== undefined) {
    sets.push("title = ?");
    args.push(patch.title);
  }
  if (patch.disabled !== undefined) {
    sets.push("disabled = ?");
    args.push(patch.disabled ? 1 : 0);
  }
  sets.push("updated_at = ?");
  args.push(new Date().toISOString(), slug, hashToken(token));
  const result = await execute(
    {
      sql: `UPDATE dynamic_links SET ${sets.join(", ")} WHERE slug = ? AND token_hash = ? RETURNING ${COLUMNS}`,
      args,
    },
    "update",
  );
  const row = firstRow(result.rows);
  return row ? toPublic(row) : null;
}

/** Deletes a link the caller holds the token for. Returns whether a record was removed. */
export async function deleteLink(slug: string, token: string): Promise<boolean> {
  const result = await execute(
    { sql: "DELETE FROM dynamic_links WHERE slug = ? AND token_hash = ?", args: [slug, hashToken(token)] },
    "delete",
  );
  return result.rowsAffected > 0;
}

/**
 * Resolves a scan: returns the destination (or null) and counts it. The read
 * and the increment are one UPDATE … RETURNING statement, which SQLite runs
 * atomically, so concurrent scans never lose a count.
 */
export async function resolveScan(slug: string): Promise<{ destination: string; disabled: boolean } | null> {
  if (!SLUG_PATTERN.test(slug)) return null;
  const result = await execute(
    {
      sql: `UPDATE dynamic_links
               SET scan_count = scan_count + 1, last_scanned_at = ?
             WHERE slug = ?
         RETURNING destination, disabled`,
      args: [new Date().toISOString(), slug],
    },
    "scan",
  );
  const row = result.rows[0];
  return row ? { destination: String(row.destination), disabled: Number(row.disabled) === 1 } : null;
}

// ------------------------------------------------------------------ rate limiting

const memoryBuckets = new Map<string, { start: number; hits: number }>();

function memoryHit(bucket: string, limit: number, windowSeconds: number): boolean {
  const now = Date.now();
  const entry = memoryBuckets.get(bucket);
  if (!entry || now - entry.start > windowSeconds * 1000) {
    memoryBuckets.set(bucket, { start: now, hits: 1 });
    if (memoryBuckets.size > 5000) memoryBuckets.clear();
    return true;
  }
  entry.hits += 1;
  return entry.hits <= limit;
}

export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = request.headers.get("x-real-ip") || forwarded || "unknown";
  // HMAC so raw addresses are never stored.
  return createHmac("sha256", rateLimitSecret()).update(ip).digest("base64url").slice(0, 32);
}

/**
 * Durable fixed-window limiter in the database (works across serverless
 * instances), with an in-memory first line of defence. The upsert is a single
 * statement, so concurrent hits on the same bucket are counted exactly.
 */
export async function rateLimit(name: string, key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const bucket = `${name}:${key}`;
  if (!memoryHit(bucket, limit, windowSeconds)) return false;
  const now = Math.floor(Date.now() / 1000);
  try {
    const result = await execute(
      {
        sql: `INSERT INTO rate_limits (bucket, window_start, hits) VALUES (?1, ?2, 1)
              ON CONFLICT (bucket) DO UPDATE SET
                hits = CASE WHEN rate_limits.window_start <= ?2 - ?3 THEN 1 ELSE rate_limits.hits + 1 END,
                window_start = CASE WHEN rate_limits.window_start <= ?2 - ?3 THEN ?2 ELSE rate_limits.window_start END
              RETURNING hits`,
        args: [bucket, now, windowSeconds],
      },
      "rate-limit",
    );
    // Opportunistic cleanup of stale buckets (the longest window is one day).
    if (Math.random() < 0.01) {
      await execute({ sql: "DELETE FROM rate_limits WHERE window_start < ?", args: [now - 2 * 86400] }, "rate-limit");
    }
    return Number(result.rows[0]?.hits ?? 0) <= limit;
  } catch {
    // Fail open on limiter errors (the in-memory window above still applies),
    // never block legitimate use because of a counter.
    return true;
  }
}
