# Deployment

QR Studio is a standard Next.js App Router project and is built for Vercel. Static codes, hosted pages, bulk generation and history need no environment variables at all. Dynamic codes need a Turso database. Nothing depends on the server's local filesystem, so it runs on Vercel's serverless functions as is.

## 1. Create the database

Follow [DYNAMIC_QR.md → Setting up Turso](DYNAMIC_QR.md#setting-up-turso) to create a database and get its URL (`libsql://…`) and an auth token.

## 2. Import the project

In Vercel, choose **Add New → Project** and import `sanithreddy06/qr-studio`. The framework preset (Next.js) and the default build command are correct.

## 3. Environment variables

Open **Project → Settings → Environment Variables**. For each variable, enter the name and value, tick the environments it applies to, and save. Mark the database token and the rate-limit secret as **Sensitive**.

| Name                   | Value                                         | Production | Preview     | Development |
| ---------------------- | --------------------------------------------- | ---------- | ----------- | ----------- |
| `NEXT_PUBLIC_SITE_URL` | `https://qr.saisanith.in`                     | ✓          |             |             |
| `TURSO_DATABASE_URL`   | `libsql://qr-studio-<org>.turso.io`           | ✓          | see below   | see below   |
| `TURSO_AUTH_TOKEN`     | token from `turso db tokens create qr-studio` | ✓          | see below   | see below   |
| `RATE_LIMIT_SECRET`    | output of `openssl rand -base64 32`           | ✓          | ✓           | ✓           |
| `STATS_KEY`            | output of `openssl rand -hex 24` (optional)   | ✓          |             |             |

**Preview and Development.** Preview deployments run code from branches that are not live yet. To keep their test links out of the production database, create a second database (`turso db create qr-studio-preview`) and add its URL and token as separate `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` entries scoped to **Preview** and **Development**. If you prefer one database for everything, tick all three environments on the production entries instead. Leaving them out of Preview simply turns dynamic codes off there.

`STATS_KEY` unlocks the owner-only usage page at `/stats?key=<STATS_KEY>` (and `/api/stats?key=…` as JSON): total QR codes generated, per day, per source and per QR type. It must be at least 16 characters; without it both answer "not found". The counts themselves are recorded whenever the database is configured.

`NEXT_PUBLIC_SITE_URL` is only needed in Production; without it, previews use their own Vercel address for short links.

After adding or changing variables, redeploy (**Deployments → ⋯ → Redeploy**) so the new values are used. To use the Development values locally, run `vercel env pull .env.local`.

None of these variables has a `NEXT_PUBLIC_` prefix except the site URL, so the database URL and token are never sent to the browser.

## 4. Custom domain

1. In the Vercel project, open **Settings → Domains** and add `qr.saisanith.in`.
2. At the DNS provider for `saisanith.in`, add the record Vercel shows, normally:

   ```
   qr  CNAME  cname.vercel-dns.com.
   ```

3. Wait for Vercel to issue the certificate. The app sends HSTS and `upgrade-insecure-requests`, so it should only be served over HTTPS.

## 5. Check the deployment

- Open `https://qr.saisanith.in/api/dynamic/status`. It returns `{"configured":true}` when the database variables are present and valid.
- Run `BASE=https://qr.saisanith.in node scripts/verify-dynamic.mjs` from a clone of the repository. It creates, edits, pauses, resumes, scans and deletes a test link. The tables are created on the first request if `npm run db:migrate` was not run beforehand.
- Scan the logo in the header. It is a real QR code for `https://qr.saisanith.in`.

If the status is `configured: true` but creating a code returns "temporarily unavailable", check the function logs in Vercel for a line starting with `[db:`. A `401` means the token is wrong or was revoked; create a new one with `turso db tokens create`.

## Other hosts

Any platform that runs `next build` and `next start` on Node.js 20.9 or later works. Set the same environment variables. Rate limits rely on the `x-forwarded-for` or `x-real-ip` header from the platform's proxy.
