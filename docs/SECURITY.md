# Security

## Threat model

QR Studio has two kinds of exposure. Its pages accept user content (text, URLs, CSV files, images) and turn it into files and links. Its optional dynamic API stores redirect destinations that anyone with a code will follow. The controls below address both.

## Input handling

- **URL rules** (`src/lib/security/url.ts`). Web URLs are normalised to `https://` when no scheme is given. Custom URIs refuse `javascript:`, `data:`, `vbscript:`, `file:`, `blob:`, `about:` and similar schemes.
- **Redirect destinations** must be `http` or `https`, without credentials, on port 80 or 443, and on a public host. Private, loopback, link-local and carrier-grade IPv4 ranges, IPv6 local ranges including mapped IPv4 addresses, hostnames without a dot, `localhost` and local suffixes such as `.local` and `.internal` are refused, as are links back into `/r/` or `/api/` on the site itself. The check runs when a link is saved and again on every redirect.
- **SVG logos** are sanitised with DOMPurify's SVG profile. Scripts, `foreignObject`, `iframe`, `embed`, `object`, `use`, `a`, event handler attributes and external references are removed before the logo is drawn or exported.
- **Raster logos** are identified by their magic bytes (PNG, JPEG, WebP) rather than by name or MIME type, limited to 1 MB, and re-encoded through a canvas, which drops metadata.
- **CSV files** are limited to 2 MB and 1,000 rows, and every row is validated with the same schema as the single-code form.
- **Hosted page fragments** are size-limited, decoded inside a `try` block and validated with Zod. Links on hosted pages must be `http` or `https`. React escapes all text.

## Dynamic API

- Management tokens are 32 random bytes. Only SHA-256 hashes are stored, and comparisons use `timingSafeEqual`.
- An unknown slug and a wrong token return the same `404`.
- Request bodies must be JSON and at most 8 KB.
- Rate limits are enforced in the database with fixed windows, counted by a single atomic upsert,, keyed by an HMAC-SHA-256 of the client address under `RATE_LIMIT_SECRET`.
- Redirects use `302` with `no-store`, `no-referrer` and `X-Robots-Tag: noindex`.

## Database

The Turso database has no public access path: the browser never receives its URL or token, and the only way in is through the route handlers. `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` are read only in server modules marked `server-only`. Every query is parameterised; the only dynamic SQL is the list of columns in an update, chosen from a fixed set. Updates and deletes include the token hash in their `WHERE` clause. `CHECK` constraints in a `STRICT` schema repeat the application's validation rules. There is no endpoint that lists codes. Database errors are logged with their code and a truncated message only, never the URL or token.

## HTTP headers

Production responses include a Content Security Policy that allows only same-origin scripts, styles, fonts and connections (plus `data:` and `blob:` for images and generated files), `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, a strict referrer policy, a restrictive `Permissions-Policy`, `Cross-Origin-Opener-Policy` and HSTS. Pages whose URL carries private data, `/p` and `/dynamic/manage`, send `Referrer-Policy: no-referrer`.

## Secrets

`.env*` files are ignored by Git except `.env.example`, which contains no values. No secret has a `NEXT_PUBLIC_` prefix.

## Reporting

Please report security issues privately through the repository's GitHub security advisories rather than in a public issue.
