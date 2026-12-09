"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

/**
 * Vercel Web Analytics (cookieless page views). Hosted pages and dynamic-code
 * management links keep their content and secret token in the URL fragment,
 * so the fragment is always removed before a page view is reported. The
 * private /stats page is never reported at all.
 */
function stripFragment(event: BeforeSendEvent): BeforeSendEvent | null {
  try {
    const url = new URL(event.url);
    // The owner's private stats page carries its access key in the query.
    if (url.pathname === "/stats" || url.pathname.startsWith("/stats/")) return null;
    url.hash = "";
    return { ...event, url: url.toString() };
  } catch {
    return event;
  }
}

export function SiteAnalytics() {
  return <Analytics beforeSend={stripFragment} />;
}
