import type { Metadata } from "next";
import { SITE_URL } from "@/lib/utils";

export const SITE_NAME = "QR Studio";
export const AUTHOR = { name: "Sai Sanith", url: "https://saisanith.in" } as const;

/** Absolute URL on the canonical origin for a site path ("/" or "/guides/x"). */
export function absoluteUrl(path: string): string {
  return path === "/" ? SITE_URL : `${SITE_URL}${path}`;
}

/**
 * Per-page metadata. Next.js merges metadata shallowly, so a page that sets no
 * `alternates` or `openGraph` would inherit the root layout's canonical ("/")
 * and social URL. Every indexable page builds its own here.
 */
export function pageMetadata(opts: {
  title: string;
  description: string;
  path: string;
  /** Use the title as-is instead of appending " · QR Studio". */
  absoluteTitle?: boolean;
  type?: "website" | "article";
  publishedTime?: string;
  modifiedTime?: string;
}): Metadata {
  const fullTitle = opts.absoluteTitle ? opts.title : `${opts.title} · ${SITE_NAME}`;
  return {
    title: opts.absoluteTitle ? { absolute: opts.title } : opts.title,
    description: opts.description,
    alternates: { canonical: opts.path },
    openGraph: {
      type: opts.type ?? "website",
      url: opts.path,
      siteName: SITE_NAME,
      locale: "en",
      title: fullTitle,
      description: opts.description,
      ...(opts.type === "article"
        ? {
            publishedTime: opts.publishedTime,
            modifiedTime: opts.modifiedTime ?? opts.publishedTime,
            authors: [AUTHOR.url],
          }
        : {}),
    },
    twitter: { card: "summary_large_image", title: fullTitle, description: opts.description },
  };
}

/** Metadata for pages that must stay out of search results (still crawlable, so the tag is seen). */
export function noindexMetadata(title: string): Metadata {
  return { title, robots: { index: false, follow: false } };
}

export type Crumb = { name: string; path: string };

export function breadcrumbJsonLd(crumbs: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: absoluteUrl(c.path),
    })),
  };
}

/** Serialises JSON-LD safely for an inline <script> (no "</script>" breakout). */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}
