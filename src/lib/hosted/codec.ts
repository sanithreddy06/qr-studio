import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";
import { SITE_URL } from "@/lib/utils";
import { hostedDocumentSchema, type HostedDocument } from "./schemas";

/**
 * Hosted pages carry their entire content inside the URL fragment, which
 * browsers never send to the server. The QR Studio page at /p decodes and
 * renders it client-side, so no database or account is required and the
 * server never sees the content.
 */
const PREFIX = "1.";

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  const base64 = typeof btoa === "function" ? btoa(binary) : Buffer.from(binary, "binary").toString("base64");
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = typeof atob === "function" ? atob(padded) : Buffer.from(padded, "base64").toString("binary");
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

/** Drops empty strings/arrays so the encoded payload stays as small as possible. */
function compact<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map(compact).filter((v) => v !== undefined) as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      const c = compact(v);
      if (c === "" || c === undefined || c === null) continue;
      if (Array.isArray(c) && c.length === 0) continue;
      out[k] = c;
    }
    return out as T;
  }
  if (typeof value === "string") return value.trim() as T;
  return value;
}

export function encodeHostedDocument(doc: HostedDocument): string {
  const json = JSON.stringify(compact(doc));
  return PREFIX + toBase64Url(deflateSync(strToU8(json), { level: 9 }));
}

export function hostedUrl(doc: HostedDocument, base = SITE_URL): string {
  return `${base}/p#${encodeHostedDocument(doc)}`;
}

export type DecodeResult = { ok: true; doc: HostedDocument } | { ok: false; error: string };

export function decodeHostedDocument(fragment: string): DecodeResult {
  const value = fragment.replace(/^#/, "").trim();
  if (!value) return { ok: false, error: "This link doesn't contain any page content." };
  if (!value.startsWith(PREFIX) || value.length > 8000) {
    return { ok: false, error: "This link isn't a valid QR Studio page." };
  }
  try {
    const json = strFromU8(inflateSync(fromBase64Url(value.slice(PREFIX.length))));
    if (json.length > 50_000) return { ok: false, error: "This page is too large." };
    const parsed = hostedDocumentSchema.safeParse(JSON.parse(json));
    if (!parsed.success) return { ok: false, error: "This page's content couldn't be read." };
    return { ok: true, doc: parsed.data };
  } catch {
    return { ok: false, error: "This link is damaged or incomplete." };
  }
}
