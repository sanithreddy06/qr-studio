import { clientKey, rateLimit } from "@/lib/server/dynamic";
import { isDynamicConfigured } from "@/lib/server/env";
import { readJson } from "@/lib/server/http";
import { parseUsage, recordUsage } from "@/lib/server/usage";

const noContent = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

/**
 * Counts a QR generation for the owner's private stats. Always answers 204,
 * even when the body is invalid, rate limited or the database is down: the
 * browser fires and forgets, and a counter must never surface as an error.
 */
export async function POST(request: Request) {
  if (!isDynamicConfigured()) return noContent();
  const body = await readJson(request);
  const usage = body ? parseUsage(body) : { ok: false as const };
  if (!usage.ok) return noContent();
  // Generous for real use (a bulk run is one request), tight enough that one
  // client can't meaningfully inflate the totals.
  if (await rateLimit("track-hour", clientKey(request), 120, 3600)) {
    await recordUsage(usage.event, usage.qrType, usage.count);
  }
  return noContent();
}
