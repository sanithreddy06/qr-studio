import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/utils";

/**
 * Only machine endpoints are blocked here. Private or utility pages
 * (/p, /dynamic/manage, /unavailable, /history) stay crawlable so search
 * engines can see their `noindex` tag; a robots.txt block would hide it and
 * could still leave the bare URL indexed. Note: robots.txt rules are prefix
 * matches, so a rule like "Disallow: /p" would also block /privacy.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/r/"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
