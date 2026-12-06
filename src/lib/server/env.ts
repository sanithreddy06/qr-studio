import "server-only";

export interface DatabaseConfig {
  url: string;
  authToken?: string;
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Server-only database configuration. Neither variable is prefixed with
 * NEXT_PUBLIC_, so Next.js never inlines them into browser bundles.
 *
 * Accepted URLs:
 * - `libsql://…`, `https://…` or `wss://…` for Turso, which need an auth token
 * - `http://localhost:…` for a local `turso dev` server
 * - `file:…` for a local SQLite file during development (never on Vercel,
 *   whose filesystem does not persist between invocations)
 */
export function databaseConfig(): DatabaseConfig | null {
  const url = process.env.TURSO_DATABASE_URL?.trim();
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim() || undefined;
  if (!url) return null;

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const protocol = parsed.protocol;
  if (protocol === "libsql:" || protocol === "https:" || protocol === "wss:") {
    return authToken ? { url, authToken } : null;
  }
  if ((protocol === "http:" || protocol === "ws:") && LOCAL_HOSTS.has(parsed.hostname)) {
    return { url, authToken };
  }
  if (protocol === "file:" && !process.env.VERCEL) {
    return { url };
  }
  return null;
}

export function isDynamicConfigured(): boolean {
  return databaseConfig() !== null;
}

/** Secret used to HMAC client addresses for rate limiting. */
export function rateLimitSecret(): string {
  return process.env.RATE_LIMIT_SECRET || process.env.TURSO_AUTH_TOKEN || "qr-studio";
}

export function siteHosts(): string[] {
  const hosts = new Set<string>(["qr.saisanith.in"]);
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (site) {
    try {
      hosts.add(new URL(site).hostname);
    } catch {
      /* ignore */
    }
  }
  if (process.env.VERCEL_URL) hosts.add(process.env.VERCEL_URL);
  return [...hosts];
}
