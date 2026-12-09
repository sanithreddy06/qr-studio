"use client";

export type GenerationEvent = "download" | "copy" | "bulk" | "history" | "dynamic-download";

/**
 * Adds to the site's private generation counter. Fire and forget: nothing
 * about the code's content or the visitor is sent, and failures are ignored.
 */
export function trackGeneration(event: GenerationEvent, type?: string, count = 1) {
  try {
    void fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event, type, count }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* ignore */
  }
}
