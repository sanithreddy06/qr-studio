"use client";

import { useEffect, useRef, useState } from "react";
import type { Artwork } from "@/lib/qr/compose";
import type { ScanCheck } from "@/lib/qr/decode";
import type { Design } from "@/lib/qr/design";
import { CapacityError } from "@/lib/qr/matrix";
import { rasterize, renderArtwork, svgToDataUrl, type RenderResult } from "@/lib/qr/render";

export type ScanState = { status: "idle" } | { status: "checking" } | ScanCheck;

export interface ArtworkState {
  art: RenderResult | null;
  previewUrl: string | null;
  error: string | null;
  rendering: boolean;
  scan: ScanState;
}

/** Runs the same decode check used by the live preview on any artwork. */
export async function verifyArtwork(art: Artwork, payload: string): Promise<ScanCheck> {
  // ZXing is loaded on first use, after the preview is already on screen.
  const { checkScan } = await import("@/lib/qr/decode");
  // Check at a modest size, like a phone camera would see it, on white.
  const width = 560;
  const canvas = await rasterize(art, width, { background: "#ffffff" });
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const first = checkScan(data, canvas.width, canvas.height, payload);
  if (first.status === "ok" || first.status === "inverted") return first;
  // Retry larger before declaring a code unreadable (fine dot styles).
  const big = await rasterize(art, 1100, { background: "#ffffff" });
  const bctx = big.getContext("2d", { willReadFrequently: true })!;
  const bdata = bctx.getImageData(0, 0, big.width, big.height).data;
  return checkScan(bdata, big.width, big.height, payload);
}

/**
 * Renders the QR artwork for a payload + design (debounced), then verifies
 * it actually decodes back to the same payload with ZXing.
 */
export function useArtwork(payload: string | null, design: Design, delay = 120): ArtworkState {
  // The last finished render, tagged with the inputs it was made from.
  const [result, setResult] = useState<{
    payload: string;
    design: Design;
    art: RenderResult | null;
    previewUrl: string | null;
    error: string | null;
    scan: ScanState;
  } | null>(null);
  const generation = useRef(0);

  useEffect(() => {
    const id = ++generation.current;
    if (!payload) return;
    const timer = setTimeout(async () => {
      try {
        const art = await renderArtwork(payload, design);
        if (id !== generation.current) return;
        const previewUrl = svgToDataUrl(art.svg);
        setResult({ payload, design, art, previewUrl, error: null, scan: { status: "checking" } });
        const scan = await verifyArtwork(art, payload);
        if (id !== generation.current) return;
        setResult({ payload, design, art, previewUrl, error: null, scan });
      } catch (err) {
        if (id !== generation.current) return;
        const message =
          err instanceof CapacityError
            ? "This is too much content for one QR code. Shorten it, or lower the error correction level."
            : "The QR code couldn't be rendered. Try a different logo or setting.";
        if (!(err instanceof CapacityError)) console.error(err);
        setResult({ payload, design, art: null, previewUrl: null, error: message, scan: { status: "idle" } });
      }
    }, delay);
    return () => clearTimeout(timer);
  }, [payload, design, delay]);

  if (!payload) return { art: null, previewUrl: null, error: null, rendering: false, scan: { status: "idle" } };
  const current = result !== null && result.payload === payload && result.design === design;
  // Keep showing the previous artwork (dimmed) while the next one renders.
  return {
    art: result?.art ?? null,
    previewUrl: result?.previewUrl ?? null,
    error: current ? result.error : null,
    rendering: !current,
    scan: current ? result.scan : { status: "checking" },
  };
}
