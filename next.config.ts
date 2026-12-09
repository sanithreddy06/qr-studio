import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

/**
 * Everything is rendered locally, so the browser only ever needs to talk to
 * this origin. Inline scripts are required by Next.js hydration (no nonce on
 * statically prerendered pages); no third-party origins are allowed.
 */
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' data: blob:", // qr-code-styling reads embedded logos via fetch(data:)
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  ...(isProd ? [{ key: "Content-Security-Policy", value: csp }] : []),
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    // The bulk tool moved to a descriptive URL; keep old links and bookmarks working.
    return [{ source: "/bulk", destination: "/bulk-qr-code-generator", permanent: true }];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Hosted pages carry content in the URL fragment; never leak it via Referer.
      { source: "/p", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
      { source: "/dynamic/manage", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
      // Owner-only stats: the access key is in the query string.
      {
        source: "/stats",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
    ];
  },
};

export default nextConfig;
