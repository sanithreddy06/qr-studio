// QR Studio database schema for Turso (libSQL / SQLite).
//
// This file is the single source of truth. It is used by the app, which
// applies it once per server instance before the first query, and by
// `npm run db:migrate`. Every statement is idempotent: it only creates what
// is missing and never drops, rewrites or truncates existing data, so it is
// safe to run on every cold start and from several instances at once.
//
// Design notes
// * The browser never talks to the database. All access goes through the
//   Next.js route handlers with a server-only auth token.
// * Guests manage their codes with a random management token. Only its
//   SHA-256 hash is stored, so a database leak doesn't reveal the tokens.
// * No personal data is stored: no IPs, user agents or locations. Scans are
//   an aggregate counter plus the time of the most recent scan.
// * Timestamps are ISO 8601 UTC strings; rate-limit windows are Unix seconds.

/** Bump when a new migration is appended to MIGRATIONS. */
export const SCHEMA_VERSION = 1;

/** @type {{ version: number, name: string, statements: string[] }[]} */
export const MIGRATIONS = [
  {
    version: 1,
    name: "dynamic_links",
    statements: [
      `CREATE TABLE IF NOT EXISTS dynamic_links (
  id              INTEGER PRIMARY KEY,
  slug            TEXT    NOT NULL UNIQUE
                  CHECK (length(slug) BETWEEN 6 AND 12 AND slug NOT GLOB '*[^A-Za-z0-9]*'),
  destination     TEXT    NOT NULL
                  CHECK (length(destination) <= 2048
                         AND (lower(substr(destination, 1, 7)) = 'http://'
                              OR lower(substr(destination, 1, 8)) = 'https://')),
  title           TEXT    NOT NULL DEFAULT '' CHECK (length(title) <= 80),
  token_hash      TEXT    NOT NULL
                  CHECK (length(token_hash) = 64 AND token_hash NOT GLOB '*[^0-9a-f]*'),
  disabled        INTEGER NOT NULL DEFAULT 0 CHECK (disabled IN (0, 1)),
  scan_count      INTEGER NOT NULL DEFAULT 0 CHECK (scan_count >= 0),
  last_scanned_at TEXT,
  created_at      TEXT    NOT NULL,
  updated_at      TEXT    NOT NULL
) STRICT`,
      `CREATE TABLE IF NOT EXISTS rate_limits (
  bucket       TEXT    PRIMARY KEY CHECK (length(bucket) <= 200),
  window_start INTEGER NOT NULL,
  hits         INTEGER NOT NULL DEFAULT 0
) STRICT`,
      `CREATE INDEX IF NOT EXISTS rate_limits_window_start ON rate_limits (window_start)`,
    ],
  },
];

const BOOKKEEPING = `CREATE TABLE IF NOT EXISTS schema_migrations (
  version    INTEGER PRIMARY KEY,
  name       TEXT    NOT NULL,
  applied_at TEXT    NOT NULL
) STRICT`;

/**
 * All statements needed to bring a database up to date, in order, with
 * positional arguments. Suitable for a single `client.batch(..., "write")`,
 * which runs them in one transaction.
 *
 * @returns {{ sql: string, args: (string | number)[] }[]}
 */
export function migrationStatements(now = new Date().toISOString()) {
  const out = [{ sql: BOOKKEEPING, args: [] }];
  for (const migration of MIGRATIONS) {
    for (const sql of migration.statements) out.push({ sql, args: [] });
    out.push({
      sql: "INSERT OR IGNORE INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)",
      args: [migration.version, migration.name, now],
    });
  }
  return out;
}
