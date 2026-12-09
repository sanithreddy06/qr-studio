import { isDynamicConfigured } from "@/lib/server/env";
import {
  ServiceUnavailableError,
  cleanTitle,
  clientKey,
  createLink,
  rateLimit,
  validateDestination,
} from "@/lib/server/dynamic";
import { error, json, readJson } from "@/lib/server/http";
import { recordUsage } from "@/lib/server/usage";

/** Create a dynamic QR code. Returns the management token exactly once. */
export async function POST(request: Request) {
  if (!isDynamicConfigured()) {
    return error("Dynamic QR codes aren't set up on this deployment yet.", 503);
  }
  const body = await readJson(request);
  if (!body) return error("Send a JSON body with a destination.", 400);

  const destination = validateDestination(body.destination);
  if (!destination.ok) return error(destination.reason, 422);

  try {
    const key = clientKey(request);
    const allowed = (await rateLimit("create-hour", key, 20, 3600)) && (await rateLimit("create-day", key, 60, 86400));
    if (!allowed) {
      return error("You've created a lot of dynamic codes recently. Please try again later.", 429, {
        "Retry-After": "3600",
      });
    }
    const { link, token } = await createLink(destination.url, cleanTitle(body.title));
    await recordUsage("dynamic", "url");
    return json({ link, token }, 201);
  } catch (err) {
    if (err instanceof ServiceUnavailableError) return error(err.message, 503);
    console.error("[dynamic:create]", err);
    return error("Something went wrong creating your code. Please try again.", 500);
  }
}
