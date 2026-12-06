import { isDynamicConfigured } from "@/lib/server/env";
import {
  SLUG_PATTERN,
  ServiceUnavailableError,
  cleanTitle,
  clientKey,
  deleteLink,
  getAuthorizedLink,
  rateLimit,
  updateLink,
  validateDestination,
} from "@/lib/server/dynamic";
import { bearer, error, json, readJson } from "@/lib/server/http";

type Context = { params: Promise<{ slug: string }> };

/**
 * Every management call needs the code's secret token in an
 * `Authorization: Bearer` header. Unknown slugs and wrong tokens get the
 * same 404 so the endpoint can't be used to probe which codes exist.
 */
async function authorize(request: Request, ctx: Context) {
  if (!isDynamicConfigured()) return { response: error("Dynamic QR codes aren't set up on this deployment yet.", 503) };
  const { slug } = await ctx.params;
  if (!SLUG_PATTERN.test(slug)) return { response: error("Code not found.", 404) };
  const key = clientKey(request);
  if (!(await rateLimit("manage", key, 120, 3600))) {
    return { response: error("Too many requests. Please slow down.", 429, { "Retry-After": "600" }) };
  }
  const token = bearer(request);
  const link = token ? await getAuthorizedLink(slug, token) : null;
  if (!link) return { response: notFound() };
  return { link, token };
}

const notFound = () => error("Code not found, or this browser doesn't have access to it.", 404);

function handle(err: unknown) {
  if (err instanceof ServiceUnavailableError) return error(err.message, 503);
  console.error("[dynamic:manage]", err);
  return error("Something went wrong. Please try again.", 500);
}

export async function GET(request: Request, ctx: Context) {
  try {
    const auth = await authorize(request, ctx);
    if ("response" in auth) return auth.response;
    return json({ link: auth.link });
  } catch (err) {
    return handle(err);
  }
}

export async function PATCH(request: Request, ctx: Context) {
  try {
    const auth = await authorize(request, ctx);
    if ("response" in auth) return auth.response;
    const body = await readJson(request);
    if (!body) return error("Send a JSON body.", 400);

    const patch: { destination?: string; title?: string; disabled?: boolean } = {};
    if ("destination" in body) {
      const check = validateDestination(body.destination);
      if (!check.ok) return error(check.reason, 422);
      patch.destination = check.url;
    }
    if ("title" in body) patch.title = cleanTitle(body.title);
    if ("disabled" in body) {
      if (typeof body.disabled !== "boolean") return error("disabled must be true or false.", 422);
      patch.disabled = body.disabled;
    }
    if (Object.keys(patch).length === 0) return error("Nothing to update.", 400);

    const link = await updateLink(auth.link.slug, auth.token, patch);
    if (!link) return notFound();
    return json({ link });
  } catch (err) {
    return handle(err);
  }
}

export async function DELETE(request: Request, ctx: Context) {
  try {
    const auth = await authorize(request, ctx);
    if ("response" in auth) return auth.response;
    if (!(await deleteLink(auth.link.slug, auth.token))) return notFound();
    return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return handle(err);
  }
}
