/**
 * Standards-based payload encoders. Each function returns the exact string
 * that is written into the QR symbol. They are pure and unit-tested.
 */

// ---------------------------------------------------------------- Wi-Fi

export type WifiSecurity = "WPA" | "WEP" | "nopass";

/** Escapes the characters reserved by the ZXing WIFI: / MECARD syntax. */
export function escapeMeCard(value: string): string {
  return value.replace(/([\\;,:"])/g, "\\$1");
}

export function encodeWifi(input: {
  ssid: string;
  password?: string;
  security: WifiSecurity;
  hidden?: boolean;
}): string {
  const parts = [`T:${input.security}`, `S:${escapeMeCard(input.ssid)}`];
  if (input.security !== "nopass" && input.password) {
    parts.push(`P:${escapeMeCard(input.password)}`);
  }
  if (input.hidden) parts.push("H:true");
  return `WIFI:${parts.join(";")};;`;
}

// ---------------------------------------------------------------- vCard

/** RFC 6350 / 2426 text escaping. */
export function escapeVCard(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

export interface VCardInput {
  firstName?: string;
  lastName?: string;
  organization?: string;
  jobTitle?: string;
  mobile?: string;
  workPhone?: string;
  email?: string;
  website?: string;
  street?: string;
  city?: string;
  region?: string;
  postalCode?: string;
  country?: string;
  note?: string;
}

export function encodeVCard(v: VCardInput): string {
  const e = (s?: string) => escapeVCard((s ?? "").trim());
  const first = (v.firstName ?? "").trim();
  const last = (v.lastName ?? "").trim();
  const fullName = [first, last].filter(Boolean).join(" ") || (v.organization ?? "").trim();
  const lines = ["BEGIN:VCARD", "VERSION:3.0", `N:${e(last)};${e(first)};;;`, `FN:${e(fullName)}`];
  if (v.organization) lines.push(`ORG:${e(v.organization)}`);
  if (v.jobTitle) lines.push(`TITLE:${e(v.jobTitle)}`);
  if (v.mobile) lines.push(`TEL;TYPE=CELL:${cleanPhone(v.mobile)}`);
  if (v.workPhone) lines.push(`TEL;TYPE=WORK,VOICE:${cleanPhone(v.workPhone)}`);
  if (v.email) lines.push(`EMAIL;TYPE=INTERNET:${v.email.trim()}`);
  if (v.website) lines.push(`URL:${v.website.trim()}`);
  if (v.street || v.city || v.region || v.postalCode || v.country) {
    lines.push(`ADR;TYPE=WORK:;;${e(v.street)};${e(v.city)};${e(v.region)};${e(v.postalCode)};${e(v.country)}`);
  }
  if (v.note) lines.push(`NOTE:${e(v.note)}`);
  lines.push("END:VCARD");
  return lines.join("\r\n");
}

// ---------------------------------------------------------------- Phone, SMS, email

/** Keeps a leading + and digits only. */
export function cleanPhone(value: string): string {
  const trimmed = value.trim();
  const digits = trimmed.replace(/[^\d]/g, "");
  return trimmed.startsWith("+") ? `+${digits}` : digits;
}

export function encodeTel(phone: string): string {
  return `tel:${cleanPhone(phone)}`;
}

/** SMSTO is the most widely supported SMS format among camera scanners. */
export function encodeSms(phone: string, message?: string): string {
  const number = cleanPhone(phone);
  return message && message.trim() ? `SMSTO:${number}:${message}` : `SMSTO:${number}`;
}

export function encodeMailto(input: { to: string; subject?: string; body?: string; cc?: string }): string {
  const params: string[] = [];
  if (input.cc) params.push(`cc=${encodeURIComponent(input.cc.trim())}`);
  if (input.subject) params.push(`subject=${encodeURIComponent(input.subject)}`);
  if (input.body) params.push(`body=${encodeURIComponent(input.body)}`);
  const to = input.to.trim();
  return `mailto:${to}${params.length ? `?${params.join("&")}` : ""}`;
}

export function encodeWhatsApp(phone: string, message?: string): string {
  const digits = cleanPhone(phone).replace(/^\+/, "");
  const text = message && message.trim() ? `?text=${encodeURIComponent(message)}` : "";
  return `https://wa.me/${digits}${text}`;
}

// ---------------------------------------------------------------- UPI

export const UPI_VPA_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,255}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/;

/** NPCI UPI deep link: upi://pay?pa=…&pn=…&am=…&cu=INR&tn=… */
export function encodeUpi(input: { vpa: string; name: string; amount?: string | number; note?: string }): string {
  const params: [string, string][] = [
    ["pa", input.vpa.trim()],
    ["pn", input.name.trim()],
  ];
  const amount = input.amount === undefined || input.amount === "" ? null : Number(input.amount);
  if (amount !== null && Number.isFinite(amount) && amount > 0) {
    params.push(["am", amount.toFixed(2)]);
  }
  params.push(["cu", "INR"]);
  if (input.note && input.note.trim()) params.push(["tn", input.note.trim()]);
  return `upi://pay?${params.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&")}`;
}

// ---------------------------------------------------------------- Maps

export function encodeMapsSearch(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query.trim())}`;
}

export function formatCoordinate(value: number): string {
  return Number(value.toFixed(6)).toString();
}

export function encodeGeo(lat: number, lng: number, format: "maps" | "geo"): string {
  const pair = `${formatCoordinate(lat)},${formatCoordinate(lng)}`;
  return format === "geo" ? `geo:${pair}` : encodeMapsSearch(pair);
}

export function encodeGoogleReview(placeId: string): string {
  return `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId.trim())}`;
}

// ---------------------------------------------------------------- Calendar

/** RFC 5545 TEXT escaping. */
export function escapeICal(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");
}

/** Formats a Date as an iCalendar UTC timestamp: 20261206T093000Z */
export function toICalUtc(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

/** Formats a Date as an iCalendar DATE value (local calendar day). */
export function toICalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

/** Parses the value of an <input type="datetime-local"> in local time. */
export function parseLocalDateTime(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(value);
  if (!m) return null;
  const [, y, mo, d, h = "0", mi = "0"] = m;
  const date = new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi));
  return Number.isNaN(date.getTime()) ? null : date;
}

export interface EventInput {
  title: string;
  start: Date;
  end: Date;
  allDay?: boolean;
  location?: string;
  description?: string;
  url?: string;
}

/** The ZXing-compatible VEVENT block that phone cameras recognise. */
export function encodeVEvent(e: EventInput): string {
  const lines = ["BEGIN:VEVENT", `SUMMARY:${escapeICal(e.title)}`];
  if (e.allDay) {
    const endExclusive = new Date(e.end.getFullYear(), e.end.getMonth(), e.end.getDate() + 1);
    lines.push(`DTSTART;VALUE=DATE:${toICalDate(e.start)}`);
    lines.push(`DTEND;VALUE=DATE:${toICalDate(endExclusive)}`);
  } else {
    lines.push(`DTSTART:${toICalUtc(e.start)}`);
    lines.push(`DTEND:${toICalUtc(e.end)}`);
  }
  if (e.location) lines.push(`LOCATION:${escapeICal(e.location)}`);
  if (e.description) lines.push(`DESCRIPTION:${escapeICal(e.description)}`);
  if (e.url) lines.push(`URL:${e.url}`);
  lines.push("END:VEVENT");
  return lines.join("\r\n");
}

/** A full .ics document (used by the hosted event page's "Add to calendar"). */
export function buildIcsFile(e: EventInput, uid: string): string {
  const body = encodeVEvent(e).split("\r\n");
  body.splice(1, 0, `UID:${uid}`, `DTSTAMP:${toICalUtc(new Date())}`);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//QR Studio//qr.saisanith.in//EN",
    "CALSCALE:GREGORIAN",
    ...body,
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

// ---------------------------------------------------------------- QR byte encoding

/**
 * qr-code-styling's bundled generator maps each UTF-16 code unit to one byte.
 * Feeding it a "binary string" of the UTF-8 bytes produces a correct UTF-8
 * byte-mode symbol for any language or emoji.
 */
export function toUtf8ByteString(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let out = "";
  for (const b of bytes) out += String.fromCharCode(b);
  return out;
}

export function utf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

/** Byte-mode capacity (version 40) for each error-correction level. */
export const BYTE_CAPACITY = { L: 2953, M: 2331, Q: 1663, H: 1273 } as const;
