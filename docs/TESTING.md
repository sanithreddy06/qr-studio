# Testing

| Command | What it checks |
| --- | --- |
| `npm run lint` | ESLint, including the React hooks rules |
| `npm run typecheck` | TypeScript in strict mode |
| `npm test` | 147 Vitest unit tests |
| `npm run test:e2e` | 17 Playwright tests against a production build |
| `npm run verify:dynamic` | 30 checks against a running dynamic API |
| `npm run db:migrate` | Applies the database schema (idempotent) |

## Unit tests

- **Encoders**: Wi-Fi and MeCard escaping, vCard folding and escaping, UPI parameters, SMS, mailto, iCalendar dates, time zones and all-day events.
- **Registry**: every type's example encodes successfully, and its payload survives a full round trip through `qrcode-generator` and the ZXing decoder.
- **Security**: URL normalisation, refused schemes, private address ranges, IPv6 forms, credentials, ports and redirect loops.
- **Bulk**: CSV parsing, byte-order marks, column auto-mapping, boolean parsing and file name de-duplication.
- **Sanitiser and composer** (jsdom): hostile SVG input and frame output.
- **Dynamic codes** (`tests/dynamic.test.ts`): create, authorise, edit, pause, resume, delete, scan counting and rate limiting, run twice: against an embedded SQLite file and over HTTP through `tests/support/hrana-server.mjs`, a small server that speaks Turso's Hrana protocol with bearer-token auth. The suite also checks that 40 concurrent scans are all counted, that data survives a fresh module instance (as with a new serverless invocation), that re-running the migration keeps data, that schema constraints reject bad rows, that a wrong token and a stopped database surface as `503` without logging the token, and that the app recovers when the database comes back.

## End-to-end tests

Playwright runs the production server and checks the result of each flow by decoding the actual output pixels, not just by looking for elements:

- PNG, transparent PNG, custom size, SVG and PDF downloads decode to the right content.
- Uploading a logo keeps the code scannable, and a hostile SVG logo is sanitised.
- Templates, presets, history reuse and low-contrast warnings.
- Bulk CSV to ZIP and to a PDF sheet.
- Hosted pages round-trip through the fragment.
- The full dynamic lifecycle in the browser: create, scan, change destination and pause, against a fresh database served over the HTTP protocol Turso uses.
- Phone layouts have no horizontal overflow and keep the preview next to the form.

`npm run test:e2e` starts that same test server with a fresh database file and a random token, and points the production build at it. Against a deployment (`BASE_URL=…`), the dynamic test is skipped when `/api/dynamic/status` reports that the backend is not configured.
