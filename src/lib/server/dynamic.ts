import "server-only";

import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { checkRedirectDestination } from "@/lib/security/url";
import { rateLimitSecret, siteHosts, supabaseConfig } from "./env";

export const SLUG_PATTERN = /^[A-Za-z0-9]{6,12}$/;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const ALPHABET = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no look-alikes

let client: SupabaseClient | null = null;

export class ServiceUnavailableError extends Error {}

function db(): SupabaseClient {
  const config = supabaseConfig();
  if (!config) throw new ServiceUnavailableError("Dynamic QR codes aren't configured on this deployment.");
  client ??= createClient(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { "x-application-name": "qr-studio" } },
  });
  return client;
}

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
  disabled: boolean;
  scan_count: number;
  last_scanned_at: string | null;
  created_at: string;
  updated_at: string;
  token_hash: string;
}

const COLUMNS = "slug,destination,title,disabled,scan_count,last_scanned_at,created_at,updated_at,token_hash";

function toPublic(row: Row): DynamicLink {
  return {
    slug: row.slug,
    destination: row.destination,
    title: row.title,
    disabled: row.disabled,
    scanCount: Number(row.scan_count),
    lastScannedAt: row.last_scanned_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function createLink(destination: string, title: string) {
  const token = generateToken();
  const token_hash = hashToken(token);
  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = generateSlug(attempt < 3 ? 8 : 10);
    const { data, error } = await db()
      .from("dynamic_links")
      .insert({ slug, destination, title, token_hash })
      .select(COLUMNS)
      .single<Row>();
    if (!error && data) return { link: toPublic(data), token };
    if (error && error.code !== "23505") throw new Error(`Database error: ${error.message}`);
  }
  throw new Error("Couldn't allocate a short link. Please try again.");
}

/** Loads a link and verifies the management token. Returns null on any mismatch. */
export async function getAuthorizedLink(slug: string, token: string): Promise<DynamicLink | null> {
  if (!SLUG_PATTERN.test(slug) || !TOKEN_PATTERN.test(token)) return null;
  const { data, error } = await db().from("dynamic_links").select(COLUMNS).eq("slug", slug).maybeSingle<Row>();
  if (error) throw new Error(`Database error: ${error.message}`);
  if (!data || !tokenMatches(token, data.token_hash)) return null;
  return toPublic(data);
}

export async function updateLink(
  slug: string,
  patch: { destination?: string; title?: string; disabled?: boolean },
): Promise<DynamicLink> {
  const { data, error } = await db().from("dynamic_links").update(patch).eq("slug", slug).select(COLUMNS).single<Row>();
  if (error || !data) throw new Error(`Database error: ${error?.message ?? "not found"}`);
  return toPublic(data);
}

export async function deleteLink(slug: string): Promise<void> {
  const { error } = await db().from("dynamic_links").delete().eq("slug", slug);
  if (error) throw new Error(`Database error: ${error.message}`);
}

/** Resolves a scan: returns the destination (or null) and counts it. */
export async function resolveScan(slug: string): Promise<{ destination: string; disabled: boolean } | null> {
  if (!SLUG_PATTERN.test(slug)) return null;
  const { data, error } = await db().rpc("resolve_dynamic_link", { p_slug: slug });
  if (error) throw new Error(`Database error: ${error.message}`);
  const row = Array.isArray(data) ? data[0] : data;
  return row ? { destination: row.destination as string, disabled: Boolean(row.disabled) } : null;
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
 * Durable fixed-window limiter in Postgres (works across serverless
 * instances), with an in-memory first line of defence.
 */
export async function rateLimit(name: string, key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const bucket = `${name}:${key}`;
  if (!memoryHit(bucket, limit, windowSeconds)) return false;
  try {
    const { data, error } = await db().rpc("rate_limit_hit", {
      p_bucket: bucket,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    });
    if (error) return true; // fail open on limiter errors, never block legitimate use
    return data !== false;
  } catch {
    return true;
  }
}
