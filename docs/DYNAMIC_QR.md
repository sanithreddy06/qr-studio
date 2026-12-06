# Dynamic codes

A dynamic code encodes a short link, `https://qr.saisanith.in/r/<slug>`, instead of the destination itself. The destination lives in a [Turso](https://turso.tech) database (hosted libSQL, compatible with SQLite), so it can be changed, paused or deleted after the code is printed.

Everything else in QR Studio works without this. When the database is not configured, the Dynamic page says so and the rest of the site is unaffected.

## How it works

1. `POST /api/dynamic` validates the destination, creates an 8-character slug from a look-alike-free alphabet and a 256-bit management token, and stores only the SHA-256 hash of the token.
2. The browser receives the token once and keeps it in IndexedDB. The management link has the form `/dynamic/manage#<slug>.<token>`; the part after `#` is never sent to a server.
3. `GET /r/<slug>` runs a single `UPDATE … RETURNING` statement that increments the scan count and returns the destination, so concurrent scans are never lost. The destination is validated again and the visitor receives a `302` with `Cache-Control: no-store` and `Referrer-Policy: no-referrer`.
4. `GET`, `PATCH` and `DELETE /api/dynamic/<slug>` require `Authorization: Bearer <token>`. An unknown slug and a wrong token both return `404`, so slugs cannot be probed. Updates and deletes also include the token hash in their `WHERE` clause, so a write can only reach the record the caller holds the token for.

Disabled, missing and unreachable links redirect to `/unavailable` with a short explanation rather than an error page. If the database is down or rejects the credentials, the API answers `503` and the error is logged without the URL or token.

## Schema

The schema is defined once, in [`src/lib/server/schema.mjs`](../src/lib/server/schema.mjs), and applied by both the app and `npm run db:migrate`.

```sql
CREATE TABLE IF NOT EXISTS dynamic_links (
  id              INTEGER PRIMARY KEY,
  slug            TEXT    NOT NULL UNIQUE,        -- 6–12 letters and digits
  destination     TEXT    NOT NULL,               -- http(s) only, at most 2048 characters
  title           TEXT    NOT NULL DEFAULT '',    -- at most 80 characters
  token_hash      TEXT    NOT NULL,               -- 64 hex characters (SHA-256)
  disabled        INTEGER NOT NULL DEFAULT 0,     -- 0 or 1
  scan_count      INTEGER NOT NULL DEFAULT 0,
  last_scanned_at TEXT,                           -- ISO 8601 UTC
  created_at      TEXT    NOT NULL,
  updated_at      TEXT    NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket       TEXT    PRIMARY KEY,               -- "<action>:<HMAC of client address>"
  window_start INTEGER NOT NULL,                  -- Unix seconds
  hits         INTEGER NOT NULL DEFAULT 0
) STRICT;

CREATE INDEX IF NOT EXISTS rate_limits_window_start ON rate_limits (window_start);

CREATE TABLE IF NOT EXISTS schema_migrations (
  version    INTEGER PRIMARY KEY,
  name       TEXT    NOT NULL,
  applied_at TEXT    NOT NULL
) STRICT;
```

`CHECK` constraints (see the source file) repeat the application's rules for slugs, destinations, titles, token hashes and the `disabled` flag, so a bad row is refused by the database too. `STRICT` tables reject values of the wrong type.

No personal data is stored: no IP addresses, user agents or locations. Rate-limit buckets use an HMAC of the client address, never the address itself, and old windows are cleaned up as new ones are written.

## Migrations

- Every statement is idempotent (`CREATE … IF NOT EXISTS`, `INSERT OR IGNORE`). Nothing drops, rewrites or truncates a table.
- The app applies the schema once per server instance, before its first query, in a single write transaction. Concurrent cold starts are safe, and a failure is retried on the next request instead of being cached.
- `npm run db:migrate` applies the same statements on demand and prints the applied versions and tables. It reads `.env.local`, `.env` or the environment.
- Future changes are appended to `MIGRATIONS` with a new version number; `schema_migrations` records which have run.

## Limits

| Action                 | Limit per client           |
| ---------------------- | -------------------------- |
| Create a link          | 20 per hour and 60 per day |
| Read, update or delete | 120 per hour               |

The counters live in the database, so they hold across serverless instances. Each instance also keeps an in-memory window as a first line of defence. If the counter cannot be written, the in-memory window still applies and the request is not blocked because of the counter alone.

## Setting up Turso

1. Install the [Turso CLI](https://docs.turso.tech/cli/introduction) and sign in with `turso auth login`. Creating a database in the web dashboard works too.
2. Create a database, close to your Vercel region:

   ```
   turso db create qr-studio
   ```

3. Get its URL and create a token:

   ```
   turso db show qr-studio --url        # libsql://qr-studio-<org>.turso.io
   turso db tokens create qr-studio     # long-lived token with read/write access
   ```

4. Add both values to Vercel (see [DEPLOYMENT.md](DEPLOYMENT.md)) as `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`, plus a random `RATE_LIMIT_SECRET`.
5. Optionally create the tables before the first visit:

   ```
   TURSO_DATABASE_URL=libsql://… TURSO_AUTH_TOKEN=… npm run db:migrate
   ```

   If you skip this, the app creates them on its first request.

6. After deploying, check everything end to end:

   ```
   BASE=https://qr.saisanith.in node scripts/verify-dynamic.mjs
   ```

   The script creates, reads, edits, pauses, resumes, scans and deletes a test link, checks that unsafe destinations are refused, that codes cannot be listed and that management needs the token.

## Local development

Create `.env.local` (it is ignored by Git) with one of:

```
# A local SQLite file. Simplest; nothing else to run.
TURSO_DATABASE_URL=file:local.db

# Or a local Turso server started with `turso dev --db-file local.db`.
TURSO_DATABASE_URL=http://127.0.0.1:8080

# Or your real Turso database (or a separate development database).
TURSO_DATABASE_URL=libsql://qr-studio-dev-<org>.turso.io
TURSO_AUTH_TOKEN=<token>
```

`vercel env pull .env.local` downloads the Development variables from Vercel instead. Restart `next dev` after changing `.env.local`.

`file:` URLs are refused when the app runs on Vercel, whose filesystem does not persist between invocations.

## Credentials

`TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` are read only inside `src/lib/server`, which imports `server-only` so it cannot be bundled into browser code. `@libsql/client` is loaded only by route handlers. The browser never talks to the database.
