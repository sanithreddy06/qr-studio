import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/utils";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/r/", "/p", "/dynamic/manage", "/unavailable"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
