# Deployment

QR Studio is a standard Next.js App Router project and is built for Vercel. Static codes, hosted pages, bulk generation and history need no environment variables at all.

## Vercel

1. In Vercel, choose **Add New → Project** and import `sanithreddy06/qr-studio`. The framework preset (Next.js) and the default build command are correct.
2. Under **Settings → Environment Variables**, add:

   | Name | Value | Needed for |
   | --- | --- | --- |
   | `NEXT_PUBLIC_SITE_URL` | `https://qr.saisanith.in` | Metadata, short links and hosted-page links |
   | `SUPABASE_URL` | Supabase project URL | Dynamic codes |
   | `SUPABASE_SECRET_KEY` | Supabase secret key | Dynamic codes (server only) |
   | `RATE_LIMIT_SECRET` | A random 32-byte string | Hashing client addresses for rate limits |

   Mark the Supabase key and the rate-limit secret as **Sensitive**.
3. Deploy.

## Custom domain

1. In the Vercel project, open **Settings → Domains** and add `qr.saisanith.in`.
2. At the DNS provider for `saisanith.in`, add the record Vercel shows, normally:

   ```
   qr  CNAME  cname.vercel-dns.com.
   ```

3. Wait for Vercel to issue the certificate. The app sends HSTS and `upgrade-insecure-requests`, so it should only be served over HTTPS.

## After deploying

- Open `/api/dynamic/status`. It returns `{"configured":true}` when the Supabase variables are present.
- Run `BASE=https://qr.saisanith.in node scripts/verify-dynamic.mjs` to test the dynamic API end to end.
- Scan the logo in the header. It is a real QR code for `https://qr.saisanith.in`.

## Other hosts

Any platform that runs `next build` and `next start` on Node.js 20.9 or later works. Set the same environment variables. Rate limits rely on the `x-forwarded-for` or `x-real-ip` header from the platform's proxy.
