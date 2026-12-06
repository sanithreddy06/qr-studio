# Changelog

All notable changes to QR Studio are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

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
