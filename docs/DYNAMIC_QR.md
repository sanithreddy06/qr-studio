# Dynamic codes

A dynamic code encodes a short link, `https://qr.saisanith.in/r/<slug>`, instead of the destination itself. The destination lives in a database, so it can be changed or switched off after the code is printed.

Everything else in QR Studio works without this. When the backend is not configured, the Dynamic page says so and the rest of the site is unaffected.

## How it works

1. `POST /api/dynamic` validates the destination, creates an 8-character slug from a look-alike-free alphabet and a 256-bit management token, and stores only the SHA-256 hash of the token.
2. The browser receives the token once and keeps it in IndexedDB. The management link has the form `/dynamic/manage#<slug>.<token>`; the part after `#` is never sent to a server.
3. `GET /r/<slug>` calls the `resolve_dynamic_link` function, which increments the scan count and returns the destination. The destination is validated again and the visitor receives a `302` with `Cache-Control: no-store` and `Referrer-Policy: no-referrer`.
4. `GET`, `PATCH` and `DELETE /api/dynamic/<slug>` require `Authorization: Bearer <token>`. An unknown slug and a wrong token both return `404`, so slugs cannot be probed.

Disabled, missing and unreachable links redirect to `/unavailable` with a short explanation rather than an error page.

## What is stored

| Column | Purpose |
| --- | --- |
| `slug` | Public short code |
| `destination` | Where scans go (`http` or `https`, at most 2048 characters) |
| `title` | Optional name, at most 80 characters |
| `token_hash` | SHA-256 of the management token |
| `disabled` | Pauses the redirect |
| `scan_count`, `last_scanned_at` | One counter per link, no visitor data |
| `created_at`, `updated_at` | Timestamps |

The `rate_limits` table stores a bucket key, which is an HMAC of the client address and never the address itself, with a counter and window start. Old windows are cleaned up as new ones are written.

## Limits

| Action | Limit per client |
| --- | --- |
| Create a link | 20 per hour and 60 per day |
| Read, update or delete | 120 per hour |

If the rate-limit function cannot be reached, the server falls back to an in-memory limiter for that instance instead of blocking everyone.

## Setting up Supabase

1. Create a project at [supabase.com](https://supabase.com). The free tier is enough.
2. Open **SQL Editor**, paste the contents of [`supabase/migrations/20261206000000_dynamic_links.sql`](../supabase/migrations/20261206000000_dynamic_links.sql) and run it. The migration is idempotent, so running it twice is safe. With the Supabase CLI, `supabase link` followed by `supabase db push` does the same.
3. In **Project Settings → API Keys**, copy the project URL and a **secret** key (`sb_secret_...`). The legacy `service_role` key also works.
4. Add these environment variables to the deployment (see [DEPLOYMENT.md](DEPLOYMENT.md)):

   ```
   SUPABASE_URL=https://<project-ref>.supabase.co
   SUPABASE_SECRET_KEY=sb_secret_...
   RATE_LIMIT_SECRET=<output of: openssl rand -base64 32>
   ```

5. Redeploy, then check the setup from your own machine:

   ```
   BASE=https://qr.saisanith.in node scripts/verify-dynamic.mjs
   ```

   The script creates, reads, updates, scans and deletes a test link, checks that unsafe destinations are refused, and confirms that the public key cannot read the tables or call the functions.

The secret key is read only inside route handlers (`src/lib/server`, marked `server-only`). It must never be given a `NEXT_PUBLIC_` prefix.

## Database security

- Row level security is enabled on both tables, with no policies, so the `anon` and `authenticated` roles can do nothing.
- Table privileges are revoked from `anon` and `authenticated`.
- `resolve_dynamic_link` and `rate_limit_hit` can be executed only by `service_role`.
- Check constraints repeat the application's rules for slugs, destinations, titles and token hashes.
