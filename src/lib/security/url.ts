/**
 * URL safety helpers shared by the client (form validation) and the server
 * (dynamic redirect service). Everything here is pure and synchronous.
 */

export const MAX_URL_LENGTH = 2048;

/** Schemes that can never be encoded or redirected to. */
const DANGEROUS_SCHEMES = new Set([
  "javascript:",
  "data:",
  "vbscript:",
  "file:",
  "blob:",
  "about:",
  "chrome:",
  "chrome-extension:",
  "view-source:",
  "filesystem:",
  "ms-settings:",
  "jar:",
]);

/**
 * Adds `https://` when the user typed a bare host like `example.com/page`.
 * Leaves anything that already has a scheme untouched.
 */
export function normalizeWebUrl(input: string): string {
  const value = input.trim();
  if (!value) return value;
  if (value.startsWith("//")) return `https:${value}`;
  // `host.tld:8080/...` and `localhost:3000` look like schemes but aren't.
  const looksLikeHostPort = /^[a-z0-9.-]+:\d+(\/|$)/i.test(value);
  if (/^[a-z][a-z0-9+.-]*:/i.test(value) && !looksLikeHostPort) return value;
  return `https://${value}`;
}

function parse(input: string): URL | null {
  try {
    return new URL(input);
  } catch {
    return null;
  }
}

/** True for http(s) URLs with a plausible public hostname. */
export function isHttpUrl(input: string): boolean {
  const url = parse(input);
  if (!url) return false;
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  if (!url.hostname) return false;
  if (input.length > MAX_URL_LENGTH) return false;
  // Require a dot in the host (or an IPv6 literal) so "https://foo" is rejected.
  return url.hostname.includes(".") || url.hostname.startsWith("[");
}

/** Rejects script-capable or local-only schemes (used for "custom URL"). */
export function isAllowedCustomUri(input: string): boolean {
  const value = input.trim();
  const match = /^([a-z][a-z0-9+.-]*):/i.exec(value);
  if (!match) return false;
  const scheme = `${match[1].toLowerCase()}:`;
  if (DANGEROUS_SCHEMES.has(scheme)) return false;
  if (/[\u0000-\u001f\u007f]/.test(value)) return false;
  if (scheme === "http:" || scheme === "https:") return isHttpUrl(value);
  return value.length <= MAX_URL_LENGTH;
}

function ipv4ToParts(host: string): number[] | null {
  // Accept only canonical dotted-quad; URL() already normalises odd forms
  // like 0x7f.1 or 2130706433 into dotted-quad.
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return null;
  const parts = m.slice(1).map(Number);
  return parts.every((p) => p >= 0 && p <= 255) ? parts : null;
}

function isPrivateIPv4([a, b]: number[]): boolean {
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
    (a === 169 && b === 254) || // link-local / cloud metadata
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224 // multicast & reserved
  );
}

function isPrivateIPv6(host: string): boolean {
  const h = host.replace(/^\[|\]$/g, "").toLowerCase();
  if (h === "::" || h === "::1") return true;
  if (/^f[cd][0-9a-f]{2}:/.test(h)) return true; // unique local fc00::/7
  if (/^fe[89ab][0-9a-f]:/.test(h)) return true; // link-local fe80::/10
  if (h.startsWith("ff")) return true; // multicast
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(h);
  if (mapped) {
    const parts = ipv4ToParts(mapped[1]);
    return parts ? isPrivateIPv4(parts) : true;
  }
  const mappedHex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(h);
  if (mappedHex) {
    const hi = parseInt(mappedHex[1], 16);
    const lo = parseInt(mappedHex[2], 16);
    return isPrivateIPv4([hi >> 8, hi & 255, lo >> 8, lo & 255]);
  }
  return false;
}

const LOCAL_SUFFIXES = [
  "localhost",
  ".localhost",
  ".local",
  ".internal",
  ".intranet",
  ".lan",
  ".home",
  ".home.arpa",
  ".corp",
  ".localdomain",
];

export type RedirectCheck = { ok: true; url: string } | { ok: false; reason: string };

/**
 * Validates a destination for the dynamic redirect service. Only public
 * http(s) destinations are allowed: no credentials, no private networks,
 * no non-standard ports, and no loops back into the redirect service.
 */
export function checkRedirectDestination(input: string, options: { selfHosts?: string[] } = {}): RedirectCheck {
  const raw = normalizeWebUrl(String(input ?? ""));
  if (!raw) return { ok: false, reason: "Enter a destination URL." };
  if (raw.length > MAX_URL_LENGTH) return { ok: false, reason: "That URL is too long (max 2048 characters)." };
  if (/[\u0000-\u001f\u007f\s]/.test(raw))
    return { ok: false, reason: "URLs can't contain spaces or control characters." };

  const url = parse(raw);
  if (!url) return { ok: false, reason: "That doesn't look like a valid URL." };
  if (url.protocol !== "https:" && url.protocol !== "http:")
    return { ok: false, reason: "Only http:// and https:// destinations are allowed." };
  if (url.username || url.password)
    return { ok: false, reason: "URLs with embedded usernames or passwords aren't allowed." };
  if (url.port && url.port !== "80" && url.port !== "443")
    return { ok: false, reason: "Custom ports aren't allowed for redirect destinations." };

  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (!host) return { ok: false, reason: "The URL is missing a hostname." };

  const v4 = ipv4ToParts(host);
  if (v4 && isPrivateIPv4(v4)) return { ok: false, reason: "Private or local network addresses aren't allowed." };
  if (host.startsWith("[") && isPrivateIPv6(host))
    return { ok: false, reason: "Private or local network addresses aren't allowed." };
  if (LOCAL_SUFFIXES.some((s) => (s.startsWith(".") ? host.endsWith(s) : host === s)))
    return { ok: false, reason: "Local network hostnames aren't allowed." };
  if (!v4 && !host.startsWith("[") && !host.includes("."))
    return { ok: false, reason: "Use a full public domain, like example.com." };

  const selfHosts = (options.selfHosts ?? []).map((h) => h.toLowerCase());
  if (selfHosts.includes(host) && /^\/(r|api)\//.test(url.pathname))
    return { ok: false, reason: "A dynamic QR can't redirect to another QR Studio redirect." };

  return { ok: true, url: url.toString() };
}
