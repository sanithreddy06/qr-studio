import { isDynamicConfigured } from "@/lib/server/env";
import { SLUG_PATTERN, resolveScan, validateDestination } from "@/lib/server/dynamic";

type Context = { params: Promise<{ slug: string }> };

function unavailable(request: Request, reason: "missing" | "disabled" | "offline") {
  const url = new URL(`/unavailable?reason=${reason}`, request.url);
  return new Response(null, {
    status: 302,
    headers: { Location: url.toString(), "Cache-Control": "no-store" },
  });
}

/**
 * Dynamic QR redirect. The printed code always points here; the
 * destination is looked up (and re-validated) on every scan, so it can be
 * changed at any time. 302 + no-store keeps browsers from caching it.
 */
export async function GET(request: Request, ctx: Context) {
  const { slug } = await ctx.params;
  if (!SLUG_PATTERN.test(slug)) return unavailable(request, "missing");
  if (!isDynamicConfigured()) return unavailable(request, "offline");

  try {
    const link = await resolveScan(slug);
    if (!link) return unavailable(request, "missing");
    if (link.disabled) return unavailable(request, "disabled");
    const check = validateDestination(link.destination);
    if (!check.ok) return unavailable(request, "disabled");
    return new Response(null, {
      status: 302,
      headers: {
        Location: check.url,
        "Cache-Control": "no-store, max-age=0",
        "Referrer-Policy": "no-referrer",
        "X-Robots-Tag": "noindex",
      },
    });
  } catch (err) {
    console.error("[redirect]", err);
    return unavailable(request, "offline");
  }
}
