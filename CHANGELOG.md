# Changelog

All notable changes to QR Studio are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [1.2.0] - 2026-12-07

### Added

- Landing pages with the working generator built in: `/url-qr-code-generator`, `/wifi-qr-code-generator`, `/vcard-qr-code-generator`, `/upi-qr-code-generator` and `/bulk-qr-code-generator`, each with instructions, FAQs and related links.
- A guides section (`/guides`) with five original articles: WiFi QR codes, UPI QR codes, static vs dynamic codes, business card codes and custom QR design.
- Server-rendered homepage content describing features, static vs dynamic codes and privacy, plus WebSite/WebApplication structured data.
- Breadcrumbs with BreadcrumbList structured data, Article structured data on guides, and a footer linking every tool and guide.
- `tests/seo.test.ts` and `e2e/seo.spec.ts` covering the sitemap, robots.txt, canonicals and landing pages.

### Changed

- Every indexable page now sets its own canonical URL, Open Graph and Twitter tags. Previously all pages inherited the homepage's canonical.
- robots.txt blocks only `/api/` and `/r/`. The old `Disallow: /p` rule also blocked `/privacy`; private pages now rely on `noindex` so crawlers can see it.
- The sitemap lists only canonical, indexable pages with real last-modified dates. `/history` is now `noindex`.
- `/bulk` permanently redirects to `/bulk-qr-code-generator`.
- pdf-lib and ZXing load on demand, cutting the homepage's JavaScript by about 40% (gzipped).
- Vercel Web Analytics loads only on Vercel and strips the URL fragment from page views. The privacy page now describes it.

## [1.1.0] - 2026-12-06

### Changed

- Dynamic codes now use [Turso](https://turso.tech) (hosted libSQL) through `@libsql/client` instead of Supabase. Configure them with `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`.
- Scan counting and rate limiting are single atomic SQL statements (`UPDATE … RETURNING` and an upsert), so concurrent requests are counted exactly.
- Updates and deletes include the token hash in their `WHERE` clause, so a write can only reach the record the caller holds the token for.
- Database failures, including wrong credentials and outages, return `503` and redirect scans to the unavailable page, and are logged without the URL or token.

### Added

- A versioned, idempotent schema (`src/lib/server/schema.mjs`) that the app applies on its first query and `npm run db:migrate` applies on demand. It never drops or rewrites existing data.
- Tests for every dynamic code operation against an embedded SQLite file and over Turso's HTTP protocol, covering concurrency, persistence across instances, bad credentials and outages.
- The end-to-end suite now runs the dynamic flow against a real database server.

### Removed

- `@supabase/supabase-js`, the Supabase migration and all Supabase configuration and documentation.

## [1.0.0] - 2026-12-06

First public release.

### Added

- Studio with 33 content types, standards-correct payloads and live validation.
- Hosted pages for links, signature cards, menus, products, events and app downloads, stored entirely in the link fragment.
- Design studio: nine templates, local presets, gradients, module and corner styles, corner colours, PNG/JPEG/WebP/SVG logos, frames and labels, quiet zone and error correction control.
- Real decode verification with ZXing and contrast warnings on every change.
- Export to PNG (up to 8192 px, optional transparency), vector SVG and PDF (single or grid sheets with cut guides).
- Bulk generation from CSV with column mapping, review, ZIP output with an index, and printable PDF sheets.
- Local history with search, reuse and one-click re-download.
- Optional dynamic codes backed by a database, with token-based management, scan counts and rate limits.
- Original brand mark that is itself a scannable QR code for qr.saisanith.in, with favicon, app icons and social image.
- Security headers, URL and redirect rules, SVG sanitisation and a locked-down database schema.
- Unit, end-to-end and API verification test suites.
