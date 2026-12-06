# Architecture

QR Studio is a client-first Next.js App Router application. The server does as little as possible: it prerenders pages and, when configured, runs the dynamic-code API.

## Directory map

```
src/
  app/
    (site)/          Studio, Bulk, Dynamic, History, Privacy, Unavailable (with header and footer)
    p/               Hosted pages, rendered without site chrome
    r/[slug]/        Dynamic redirect route
    api/dynamic/     Create, manage and status route handlers
  components/
    studio/          Type picker, forms, design panel, preview, export
    bulk/ dynamic/ history/ hosted/ brand/ layout/ ui/
  lib/
    qr/              Registry, encoders, design model, matrix, render, compose, decode
    hosted/          Hosted page schemas and the fragment codec
    export/          File names, PNG/SVG/PDF builders
    bulk/            CSV parsing, mapping and row building
    storage/         IndexedDB history, presets, drafts, dynamic link references
    security/        URL rules, SVG and image upload handling
    server/          Environment, Turso client, schema, rate limiting (server-only)
scripts/             Brand asset generator, database migration, dynamic API verification
tests/ e2e/          Vitest unit tests and Playwright end-to-end tests
```

## The type registry

Every content type is one entry in `src/lib/qr/registry.ts`: its fields, a Zod schema, default values, an `encode` function and a file label. The form, validation, bulk CSV template and column mapping, history labels and file names are all derived from that one entry, so adding a type is a single change.

Encoders live in `src/lib/qr/encoders.ts` and are pure functions with unit tests for escaping and edge cases.

## Rendering pipeline

1. **Encode.** The registry turns form values into a payload string.
2. **Matrix.** `qrcode-generator` builds the module matrix in byte mode, with UTF-8 handled explicitly, and reports the version and capacity.
3. **Style.** `qr-code-styling` draws the matrix as SVG at a 1000 px base size with the chosen modules, corners, gradient and logo.
4. **Compose.** `compose.ts` wraps the code in the chosen frame and label as one SVG document.
5. **Verify.** The artwork is rasterised at two sizes and decoded with ZXing, both normally and inverted. The result is compared with the payload and shown as scannable, inverted, mismatched or unreadable, together with a contrast rating.
6. **Export.** The same SVG is rasterised to any PNG size, saved as SVG, or placed into a PDF with `pdf-lib`.

Renders are keyed by payload and design, so a slow render can never overwrite a newer one, and downloads are disabled while a render is in progress.

## Hosted pages

Links pages, signature cards, menus, product pages, event pages and app download pages are encoded as compact JSON, compressed with deflate, written as base64url and placed in the URL fragment: `/p#1.<data>`. The `/p` route decodes and validates the fragment with Zod in the browser and renders the page. Nothing is stored and nothing reaches the server. The leading `1.` is a format version.

## Local data

`idb-keyval` stores history (100 entries, de-duplicated), presets (50), the current draft and references to dynamic codes in IndexedDB. A storage event keeps open tabs in sync. Moving a history entry or bulk design into the studio uses `sessionStorage` for a single hand-off.

## Server

The only server code is in `src/app/api`, `src/app/r` and `src/lib/server`. It uses `@libsql/client` to reach a Turso database with a server-only token, imports `server-only` so it cannot be bundled into client code, reads JSON bodies of at most 8 KB, and returns uniform errors. One client is created per server instance and reused across requests. The schema is applied idempotently before the instance's first query; any database failure becomes a `503` rather than a crash. See [DYNAMIC_QR.md](DYNAMIC_QR.md) for the data model.

## Brand assets

`scripts/generate-brand.mjs` builds the mark from a real version 2 QR code for `https://qr.saisanith.in`, with rounded finder patterns and the accent colour in their centres. It writes `src/app/icon.svg`, `public/brand/mark.svg` and the inline component data. Tests confirm the generated assets decode back to the site address.
