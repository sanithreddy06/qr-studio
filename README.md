<p align="center">
  <img src="public/brand/mark.svg" width="88" alt="QR Studio mark: a scannable QR code for qr.saisanith.in" />
</p>

<h1 align="center">QR Studio</h1>

<p align="center">
  A calm, precise QR code studio. Free, no sign-up, no ads, and private by default.<br />
  <a href="https://qr.saisanith.in"><strong>qr.saisanith.in</strong></a>
</p>

<p align="center">
  <img src="docs/screenshots/studio.png" alt="QR Studio: website details, design templates and a framed live preview marked as verified scannable" />
</p>

## What it is

QR Studio makes QR codes for 33 kinds of content, from a simple link to Wi-Fi credentials, contact cards, UPI payments, calendar events and restaurant menus. Each code can be styled with colours, gradients, module shapes, a logo and a frame, then exported as a print-ready PNG, a clean SVG or a PDF.

Every code is generated in your browser. Nothing you type is uploaded, there is no account to create, and the finished files belong to you.

## Why it exists

Most QR generators online are built as funnels. The free code is low resolution, the "free" link quietly redirects through a tracking domain that stops working when a trial ends, and the page is wrapped in banners. A QR code printed on a menu or a business card should outlive any subscription.

QR Studio is the opposite. Static codes encode your content directly, so they work forever without any server. Hosted pages carry their content inside the link itself. The only feature that needs a database, dynamic codes, says so plainly and is entirely optional.

## Design philosophy

- **Honest output.** A code is only called scannable after it has been decoded back, pixel for pixel, with a real QR reader and compared with what you typed. Low contrast, inverted colours and oversized logos are flagged before you download.
- **Standards first.** Payloads follow the formats phones actually understand: `WIFI:` with MeCard escaping, vCard 3.0 with CRLF line endings, `upi://pay`, `SMSTO:`, RFC 6068 `mailto:`, iCalendar `VEVENT` with UTC times, and `geo:` URIs.
- **Quiet interface.** Warm neutrals, one accent colour, generous spacing and a single path through the page: choose a type, fill in the details, customise, export. It works the same with a mouse, a keyboard or a thumb.
- **Private by construction.** History, presets and drafts live in your browser's IndexedDB. The only analytics are cookieless Vercel Web Analytics page views, which never include the URL fragment where hosted-page content and management keys live.

## Features

### 33 content types

| Category | Types |
| --- | --- |
| Links and social | Website, YouTube, Instagram, LinkedIn, GitHub, Facebook, multiple links page |
| People | vCard contact, résumé, portfolio, email signature card |
| Contact | Phone call, email, SMS, WhatsApp |
| Connectivity | Wi-Fi, hidden Wi-Fi network |
| Business | UPI payment, menu, product page, Google review, feedback form |
| Places | Maps search, GPS coordinates, street address |
| Events | Calendar event, event page, registration form |
| Files and apps | PDF, cloud file, app download page |
| Text | Plain text, custom URI |

Types marked as **hosted pages** in the studio (multiple links, email signature card, menu, product, event and app download) open a small, mobile-friendly page. The page content is compressed into the link's `#fragment`, so it is never sent to a server and needs no database. Everything else is a plain static code.

### Design studio

<img src="docs/screenshots/design.png" alt="Logo tab with an uploaded logo, centre placement, size and padding sliders, and a red gradient code" />

- Nine starting templates, plus your own presets saved locally.
- Solid colours or linear and radial gradients, transparent backgrounds, and separate colours for the corner markers.
- Six module styles, three corner frame styles and two corner dot styles.
- PNG, JPEG, WebP or SVG logos, placed in the centre or as a corner badge, with adjustable size and padding. Error correction moves to High automatically when a logo is added.
- Frames with a scan label above or below, a border, or a caption.
- Quiet zone and error correction control (L, M, Q, H).
- A live contrast check and a real decode test on every change.

### Export

- PNG from 512 to 4096 px, or any custom size up to 8192 px, with an optional transparent background.
- SVG that stays vector, including SVG logos.
- PDF at A4 or US Letter, single code or a grid of copies with cut guides, rasterised at 600 dpi.
- Meaningful file names, such as `qr-studio-wifi-home-network.png`.
- Copy the image straight to the clipboard.

### Bulk generation

<img src="docs/screenshots/bulk.png" alt="Bulk page with a CSV mapped to fields and a review table of rows ready to generate" />

Upload or paste a CSV of up to 1,000 rows, map its columns to the fields of any type, review the rows that are valid and the ones that are not, and download a ZIP of PNG or SVG files with an `index.csv`, or a printable PDF sheet with labels. A template CSV is provided for every type.

### Dynamic codes

<img src="docs/screenshots/dynamic.png" alt="A newly created dynamic code with its short link, scan count, and controls to change the destination" />

A dynamic code points at a short link such as `qr.saisanith.in/r/k7Hq2mPa`, so the destination can be changed, paused or deleted after the code is printed. Links are stored in a Turso database. There is no account. Creating a link returns a private management link that only your browser keeps. Scan counts are recorded as a single number per link, with no visitor data.

### History

Every code you export is saved in your browser. You can search it, reopen a code in the studio with its design, download it again in one click, or clear it.

### On the phone

<p>
  <img src="docs/screenshots/mobile.png" width="280" alt="The studio on a phone, with the preview directly after the content form" />
  &nbsp;
  <img src="docs/screenshots/hosted-card.png" width="280" alt="A hosted email signature card on a phone, with a button to save the contact" />
</p>

## Security

- URLs are normalised and checked. `javascript:`, `data:`, `file:` and similar schemes are refused everywhere.
- Dynamic destinations must be public `http` or `https` addresses. Private and loopback IP ranges, local hostnames, embedded credentials, unusual ports and loops back into the site are rejected, both when saved and again at redirect time.
- Uploaded SVG logos are sanitised with DOMPurify (no scripts, event handlers, `foreignObject` or external references). Raster logos are identified by their magic bytes and re-encoded.
- Management tokens are 256-bit random values. Only their SHA-256 hashes are stored, and they are compared in constant time.
- The database is reachable only from server code, with credentials that never reach the browser. Every query is parameterised, and updates and deletes are scoped to the token holder's own record.
- Rate limits are enforced in the database, so they hold across serverless instances, and are keyed by an HMAC of the client address, so raw IP addresses are never stored.
- A strict Content Security Policy, `frame-ancestors 'none'`, HSTS and a no-referrer policy on pages that carry private data in the URL.

More detail is in [docs/SECURITY.md](docs/SECURITY.md).

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Studio UI] --> ENC[Payload encoders]
    ENC --> R[qr-code-styling renderer]
    R --> V[ZXing decode check]
    R --> X[PNG / SVG / PDF / ZIP export]
    UI <--> IDB[(IndexedDB: history, presets)]
  end
  subgraph Vercel
    API[/api/dynamic route handlers/]
    RD[/r/slug redirect/]
  end
  subgraph Turso
    DB[(libSQL)]
  end
  UI -- dynamic codes only --> API
  API --> DB
  RD --> DB
```

The app is a Next.js App Router project. Pages are statically prerendered, and all QR work happens on the client. Three small route handlers and one redirect route are the only server code, and they talk to a Turso database with a server-only token. The design is described in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Built with

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Radix UI primitives in the shadcn/ui style · qr-code-styling · qrcode-generator · ZXing · React Hook Form · Zod · pdf-lib · Papa Parse · JSZip · DOMPurify · fflate · Turso (libSQL) · Vercel

## Quality

- 147 unit tests, including round trips that encode every content type, render a QR matrix and decode it again with ZXing.
- 17 end-to-end Playwright tests on a production build, covering every export format, logo upload, SVG sanitisation, bulk ZIP and PDF generation, hosted pages, the full dynamic code lifecycle against a live database over the Turso protocol, and phone layouts.
- Dynamic code tests that run every operation against both an embedded SQLite file and the HTTP protocol Turso uses, including concurrent scans, persistence across fresh instances, wrong credentials and database outages.
- A 30-check script that probes a deployed dynamic API end to end.

See [docs/TESTING.md](docs/TESTING.md).

## What's next

- Scan statistics per day, still without any visitor data.
- Shareable design presets.
- Optional password protection for hosted pages.
- More languages for the interface.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Dynamic codes and Turso setup](docs/DYNAMIC_QR.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Security](docs/SECURITY.md)
- [Testing](docs/TESTING.md)
- [Changelog](CHANGELOG.md)

## Credits

Designed and built by [Sai Sanith](https://saisanith.in). The QR Studio mark is itself a working QR code that opens this site.

QR Code is a registered trademark of DENSO WAVE INCORPORATED.

© 2026 Sai Sanith. All rights reserved.
