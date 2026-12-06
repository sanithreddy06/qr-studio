import "server-only";

/**
 * Server-only configuration. None of these values are prefixed with
 * NEXT_PUBLIC_, so Next.js never inlines them into browser bundles.
 */
export function supabaseConfig(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY)?.trim();
  if (!url || !key) return null;
  if (!/^https:\/\/[a-z0-9.-]+(:\d+)?\/?$/i.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(url)) {
    return null;
  }
  return { url, key };
}

export function isDynamicConfigured(): boolean {
  return supabaseConfig() !== null;
}

/** Secret used to HMAC client addresses for rate limiting. */
export function rateLimitSecret(): string {
  return (
    process.env.RATE_LIMIT_SECRET ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "qr-studio"
  );
}

export function siteHosts(): string[] {
  const hosts = new Set<string>(["qr.saisanith.in"]);
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (site) {
    try {
      hosts.add(new URL(site).hostname);
    } catch {
      /* ignore */
    }
  }
  if (process.env.VERCEL_URL) hosts.add(process.env.VERCEL_URL);
  return [...hosts];
}
