import { isDynamicConfigured } from "@/lib/server/env";
import { error, json } from "@/lib/server/http";
import { statsKeyMatches, usageSummary } from "@/lib/server/usage";

/** Owner-only JSON version of /stats. Answers 404 to anyone without the key. */
export async function GET(request: Request) {
  const key = new URL(request.url).searchParams.get("key");
  if (!statsKeyMatches(key)) return error("Not found", 404);
  if (!isDynamicConfigured()) return error("The database isn't configured.", 503);
  try {
    return json(await usageSummary(), 200, { "X-Robots-Tag": "noindex", "Referrer-Policy": "no-referrer" });
  } catch {
    return error("The database is temporarily unavailable.", 503);
  }
}
