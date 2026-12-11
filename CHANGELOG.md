# Changelog

All notable changes to QR Studio are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Android app (`mobile/`). A Capacitor app that opens the live site, so every feature matches the web and updates without a new APK. Exports save to Downloads/QR Studio, "Copy image" and copy-link use the Android clipboard, the share sheet works, the back button walks the site's history, and an offline screen reconnects by itself. Layout reflows in place on rotate, fold/unfold, split screen and tablet windows. GitHub Actions builds the APK and App Bundle, tests them on an emulator at phone, foldable and tablet sizes, and publishes them as a GitHub release.

## [1.3.0] - 2026-12-09

### Added

- Private generation counter. Every download, copied image, bulk run (counted per code), history re-download and dynamic code adds to anonymous daily totals by QR type. Only the count, the day and the QR type are stored: never the content, the design or anything about the visitor.
- Owner-only stats page at `/stats?key=<STATS_KEY>` with all-time, today, 7-day and 30-day totals, a 30-day chart and breakdowns by source and QR type, plus the same data as JSON at `/api/stats`. Without the key it is an ordinary 404, it is `noindex`, and it is never reported to Vercel Analytics.

## [1.2.1] - 2026-12-07

### Fixed

- Pages no longer scroll sideways on phones. Hidden labels inside the template and preset strips leaked out of their scrolling row and made every studio page up to 700px wide.
- The header fits a folded Galaxy Fold (280px): tighter spacing below 360px, and the logo stands in for "Create" below 340px.
- The download panel, file name field and size menus shrink to fit narrow screens instead of spilling out of the preview card; size and paper options stack when the panel is narrow.
- Long links, names and button labels wrap instead of pushing content off screen (guides' call to action, hosted link pages).
- Dialogs fit and scroll on short landscape screens; select menus stay inside the screen.

### Changed

- Tablets and unfolded foldables (768px and up) get the side-by-side studio with the preview beside the form. The preview only stays pinned while scrolling when the screen is tall enough to show all of it.
- The QR type grid and its filters adapt to the space they have (1, 2 or 4 columns) rather than the screen width.
- Edge-to-edge display on notched iPhones (`viewport-fit=cover`) with safe-area padding for the sides, header, footer, hosted pages and toasts.

### Added

- `e2e/responsive.spec.ts`: checks every page, and the studio while creating, customising and exporting, for sideways overflow at 10 screen sizes from 280px phones to tablets and dual-screen devices.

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
