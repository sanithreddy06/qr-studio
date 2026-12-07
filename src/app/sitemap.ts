import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo";
import { GUIDES_INDEX, GUIDE_PAGES, TOOL_PAGES } from "@/lib/site-pages";

/** Date the site's evergreen pages last changed meaningfully. Bump when their content changes. */
const PAGES_UPDATED = "2026-12-07";

/**
 * Canonical, indexable pages only. Excluded on purpose: /api/*, /r/* (dynamic
 * redirects), /p (hosted pages; content lives in the URL fragment),
 * /dynamic/manage and /unavailable (private/utility), /history (per-browser,
 * empty to crawlers) and /bulk (redirects to /bulk-qr-code-generator).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages: { path: string; lastModified: string }[] = [
    { path: "/", lastModified: PAGES_UPDATED },
    ...Object.values(TOOL_PAGES).map((p) => ({ path: p.path, lastModified: PAGES_UPDATED })),
    { path: "/dynamic", lastModified: PAGES_UPDATED },
    { path: GUIDES_INDEX.path, lastModified: PAGES_UPDATED },
    ...Object.values(GUIDE_PAGES).map((g) => ({ path: g.path, lastModified: g.updated })),
    { path: "/privacy", lastModified: PAGES_UPDATED },
  ];
  return pages.map((p) => ({ url: absoluteUrl(p.path), lastModified: p.lastModified }));
}
