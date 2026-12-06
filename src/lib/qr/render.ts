"use client";

import type { Options } from "qr-code-styling";
import { composeArtwork, type Artwork } from "./compose";
import type { Design } from "./design";
import { toUtf8ByteString } from "./encoders";
import { buildMatrix } from "./matrix";

/** Base size of the QR square in SVG user units. Exports scale from this. */
export const BASE_SIZE = 1000;

type QRCodeStylingCtor = typeof import("qr-code-styling").default;
let ctorPromise: Promise<QRCodeStylingCtor> | null = null;

function loadStyling(): Promise<QRCodeStylingCtor> {
  ctorPromise ??= import("qr-code-styling").then((m) => m.default);
  return ctorPromise;
}

function stylingOptions(payload: string, design: Design, size: number, margin: number): Options {
  const gradient = design.gradient.enabled
    ? {
        type: design.gradient.type,
        rotation: (design.gradient.rotation * Math.PI) / 180,
        colorStops: [
          { offset: 0, color: design.gradient.from },
          { offset: 1, color: design.gradient.to },
        ],
      }
    : undefined;

  const cornerSquareColor = design.customCorners ? design.cornerSquareColor : undefined;
  const cornerDotColor = design.customCorners ? design.cornerDotColor : undefined;
  const centerLogo = design.logo && design.logo.position === "center" ? design.logo : null;

  const options: Options = {
    type: "svg",
    width: size,
    height: size,
    margin,
    data: toUtf8ByteString(payload),
    image: centerLogo?.dataUrl,
    qrOptions: { errorCorrectionLevel: design.errorCorrection, mode: "Byte", typeNumber: 0 },
    imageOptions: {
      hideBackgroundDots: centerLogo?.clearBackground ?? true,
      imageSize: centerLogo?.size ?? 0.4,
      margin: centerLogo ? Math.round((centerLogo.padding / 100) * size * 0.1) : 0,
      saveAsBlob: false, // keep vector SVG logos as-is (already sanitised data URLs)
    },
    dotsOptions: { type: design.dotsType, color: design.foreground, gradient, roundSize: true },
    cornersSquareOptions: {
      type: design.cornerSquareType,
      color: cornerSquareColor ?? design.foreground,
      gradient: cornerSquareColor ? undefined : gradient,
    },
    cornersDotOptions: {
      type: design.cornerDotType,
      color: cornerDotColor ?? design.foreground,
      gradient: cornerDotColor ? undefined : gradient,
    },
    backgroundOptions: { color: design.transparent ? "transparent" : design.background },
  };
  // qr-code-styling merges options deeply and chokes on explicit `undefined`s.
  return JSON.parse(JSON.stringify(options));
}

export interface RenderResult extends Artwork {
  modules: number;
  version: number;
}

/**
 * Renders a payload + design into the final composed SVG artwork.
 * Throws CapacityError when the payload doesn't fit.
 */
export async function renderArtwork(payload: string, design: Design): Promise<RenderResult> {
  const matrix = buildMatrix(payload, design.errorCorrection);
  const size = BASE_SIZE;
  // qr-code-styling floors the module size, so distribute the remainder into the margin.
  const totalModules = matrix.count + design.quietZone * 2;
  const moduleSize = Math.floor(size / totalModules);
  const margin = Math.floor((size - moduleSize * matrix.count) / 2);

  const QRCodeStyling = await loadStyling();
  const qr = new QRCodeStyling(stylingOptions(payload, design, size, margin));
  const blob = (await qr.getRawData("svg")) as Blob | null;
  if (!blob) throw new Error("The QR code couldn't be rendered.");
  const qrSvg = await blob.text();
  const art = composeArtwork({ qrSvg, qrSize: size, margin, design });
  return { ...art, modules: matrix.count, version: matrix.version };
}

// ------------------------------------------------------------ rasterising

export function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("The artwork couldn't be rasterised."));
    img.src = src;
  });
}

/** Draws the artwork onto a canvas at the requested pixel width. */
export async function rasterize(
  art: Artwork,
  targetWidth: number,
  options: { background?: string | null } = {},
): Promise<HTMLCanvasElement> {
  const scale = targetWidth / art.width;
  const width = Math.max(1, Math.round(art.width * scale));
  const height = Math.max(1, Math.round(art.height * scale));
  const sized = art.svg.replace(
    /^<svg([^>]*?)width="[^"]*" height="[^"]*"/,
    `<svg$1width="${width}" height="${height}"`,
  );
  const img = await loadImage(svgToDataUrl(sized));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas isn't available in this browser.");
  if (options.background) {
    ctx.fillStyle = options.background;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, width, height);
  return canvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement, type = "image/png"): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Export failed."))), type);
  });
}
