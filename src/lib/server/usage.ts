import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";
import { TYPE_MAP } from "@/lib/qr/registry";
import { execute } from "./db";
import { isDynamicConfigured } from "./env";

/**
 * Site-wide generation counter for the owner's private /stats page.
 *
 * Only daily totals are stored (day × event × QR type). Nothing about the
 * visitor is recorded: no IP, user agent, content or design. The QR content
 * never leaves the browser.
 */

export const USAGE_EVENTS = {
  download: "Studio downloads",
  copy: "Copied as image",
  bulk: "Bulk generator codes",
  history: "Re-downloads from history",
  dynamic: "Dynamic codes created",
  "dynamic-download": "Dynamic code downloads",
} as const;

export type UsageEvent = keyof typeof USAGE_EVENTS;

/** A bulk run produces at most 1,000 codes (see MAX_ROWS in lib/bulk/csv). */
export const MAX_COUNT_PER_EVENT = 1000;

/** Days are bucketed in India time, where the site's owner is. */
export const STATS_TIME_ZONE = "Asia/Kolkata";

export function usageDay(date = new Date(), timeZone = STATS_TIME_ZONE): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function isUsageEvent(value: unknown): value is UsageEvent {
  return typeof value === "string" && Object.hasOwn(USAGE_EVENTS, value);
}

export function parseUsage(
  body: Record<string, unknown>,
): { ok: true; event: UsageEvent; qrType: string; count: number } | { ok: false } {
  // Dynamic codes are counted by the server when they're created, never by the browser.
  if (!isUsageEvent(body.event) || body.event === "dynamic") return { ok: false };
  const qrType = body.type === undefined || body.type === "" ? "" : body.type;
  if (typeof qrType !== "string" || (qrType !== "" && !Object.hasOwn(TYPE_MAP, qrType))) return { ok: false };
  const count = body.count === undefined ? 1 : body.count;
  if (typeof count !== "number" || !Number.isInteger(count) || count < 1 || count > MAX_COUNT_PER_EVENT) {
    return { ok: false };
  }
  return { ok: true, event: body.event, qrType, count };
}

/** Adds to today's counter. Never throws: counting must not break the product. */
export async function recordUsage(event: UsageEvent, qrType = "", count = 1): Promise<void> {
  if (!isDynamicConfigured()) return;
  try {
    await execute(
      {
        sql: `INSERT INTO usage_counters (day, event, qr_type, count) VALUES (?1, ?2, ?3, ?4)
              ON CONFLICT (day, event, qr_type) DO UPDATE SET count = usage_counters.count + ?4`,
        args: [usageDay(), event, qrType, count],
      },
      "usage",
    );
  } catch {
    /* already logged by execute(); a lost count is better than a failed request */
  }
}

export interface UsageSummary {
  total: number;
  today: number;
  last7: number;
  last30: number;
  since: string | null;
  byEvent: { event: string; label: string; count: number }[];
  byType: { type: string; label: string; count: number }[];
  daily: { day: string; count: number }[];
}

function shiftDay(day: string, offset: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

export async function usageSummary(): Promise<UsageSummary> {
  const today = usageDay();
  const from30 = shiftDay(today, -29);
  const from7 = shiftDay(today, -6);

  const [totals, events, types, daily] = await Promise.all([
    execute(
      {
        sql: `SELECT COALESCE(SUM(count), 0) AS total,
                     COALESCE(SUM(CASE WHEN day = ?1 THEN count END), 0) AS today,
                     COALESCE(SUM(CASE WHEN day >= ?2 THEN count END), 0) AS last7,
                     COALESCE(SUM(CASE WHEN day >= ?3 THEN count END), 0) AS last30,
                     MIN(day) AS since
              FROM usage_counters`,
        args: [today, from7, from30],
      },
      "usage-summary",
    ),
    execute(
      "SELECT event, SUM(count) AS count FROM usage_counters GROUP BY event ORDER BY count DESC",
      "usage-summary",
    ),
    execute(
      `SELECT qr_type, SUM(count) AS count FROM usage_counters WHERE qr_type <> ''
       GROUP BY qr_type ORDER BY count DESC LIMIT 15`,
      "usage-summary",
    ),
    execute(
      { sql: "SELECT day, SUM(count) AS count FROM usage_counters WHERE day >= ? GROUP BY day", args: [from30] },
      "usage-summary",
    ),
  ]);

  const t = totals.rows[0] ?? {};
  const perDay = new Map(daily.rows.map((r) => [String(r.day), Number(r.count)]));
  return {
    total: Number(t.total ?? 0),
    today: Number(t.today ?? 0),
    last7: Number(t.last7 ?? 0),
    last30: Number(t.last30 ?? 0),
    since: t.since ? String(t.since) : null,
    byEvent: events.rows.map((r) => {
      const event = String(r.event);
      return { event, label: isUsageEvent(event) ? USAGE_EVENTS[event] : event, count: Number(r.count) };
    }),
    byType: types.rows.map((r) => {
      const type = String(r.qr_type);
      return { type, label: TYPE_MAP[type]?.name ?? type, count: Number(r.count) };
    }),
    daily: Array.from({ length: 30 }, (_, i) => {
      const day = shiftDay(from30, i);
      return { day, count: perDay.get(day) ?? 0 };
    }),
  };
}

// ------------------------------------------------------------------ access key

const MIN_KEY_LENGTH = 16;

const digest = (value: string) => createHash("sha256").update(value).digest();

/**
 * True when `candidate` matches the STATS_KEY environment variable. A missing
 * or short key disables the page entirely, so it can't be guessed.
 */
export function statsKeyMatches(candidate: unknown): boolean {
  const expected = process.env.STATS_KEY?.trim() ?? "";
  if (expected.length < MIN_KEY_LENGTH || typeof candidate !== "string" || !candidate) return false;
  return timingSafeEqual(digest(candidate), digest(expected));
}
