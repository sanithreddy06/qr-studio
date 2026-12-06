# Testing

| Command | What it checks |
| --- | --- |
| `npm run lint` | ESLint, including the React hooks rules |
| `npm run typecheck` | TypeScript in strict mode |
| `npm test` | 121 Vitest unit tests |
| `npm run test:e2e` | 17 Playwright tests against a production build |
| `npm run verify:dynamic` | 27 checks against a running dynamic API |

## Unit tests

- **Encoders**: Wi-Fi and MeCard escaping, vCard folding and escaping, UPI parameters, SMS, mailto, iCalendar dates, time zones and all-day events.
- **Registry**: every type's example encodes successfully, and its payload survives a full round trip through `qrcode-generator` and the ZXing decoder.
- **Security**: URL normalisation, refused schemes, private address ranges, IPv6 forms, credentials, ports and redirect loops.
- **Bulk**: CSV parsing, byte-order marks, column auto-mapping, boolean parsing and file name de-duplication.
- **Sanitiser and composer** (jsdom): hostile SVG input and frame output.

## End-to-end tests

Playwright runs the production server and checks the result of each flow by decoding the actual output pixels, not just by looking for elements:

- PNG, transparent PNG, custom size, SVG and PDF downloads decode to the right content.
- Uploading a logo keeps the code scannable, and a hostile SVG logo is sanitised.
- Templates, presets, history reuse and low-contrast warnings.
- Bulk CSV to ZIP and to a PDF sheet.
- Hosted pages round-trip through the fragment.
- The full dynamic lifecycle: create, scan, change destination, disable and delete, against a Postgres and PostgREST setup that mirrors Supabase roles.
- Phone layouts have no horizontal overflow and keep the preview next to the form.

The dynamic test is skipped when `/api/dynamic/status` reports that the backend is not configured.
