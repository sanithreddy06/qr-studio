"use client";

import DOMPurify from "dompurify";

export const MAX_LOGO_BYTES = 1024 * 1024; // 1 MB
const RASTER_TYPES = ["image/png", "image/jpeg", "image/webp"];

export class UploadError extends Error {}

/**
 * Sanitises an SVG document: removes scripts, event handlers, foreignObject,
 * external references and anything else that isn't static vector artwork.
 * Logos are only ever displayed through <img>/<image>, which adds a second
 * layer of protection (no script execution, no network fetches).
 */
export function sanitizeSvg(source: string): string {
  const clean = DOMPurify.sanitize(source, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ["script", "foreignObject", "iframe", "embed", "object", "use", "a"],
    FORBID_ATTR: ["onload", "onerror", "onclick", "onmouseover"],
    ALLOW_DATA_ATTR: false,
  });
  if (!/^\s*<svg[\s>]/i.test(clean)) {
    throw new UploadError("That SVG couldn't be read. Try exporting it again or use a PNG.");
  }
  // Drop any remaining external references (images, fonts, etc.).
  const doc = new DOMParser().parseFromString(clean, "image/svg+xml");
  const svg = doc.documentElement;
  if (svg.nodeName.toLowerCase() !== "svg" || doc.querySelector("parsererror")) {
    throw new UploadError("That SVG couldn't be read.");
  }
  doc.querySelectorAll("*").forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const value = attr.value.trim().toLowerCase();
      if (name.startsWith("on")) el.removeAttribute(attr.name);
      if (
        (name === "href" || name === "xlink:href" || name === "src") &&
        !value.startsWith("#") &&
        !value.startsWith("data:image/png") &&
        !value.startsWith("data:image/jpeg")
      ) {
        el.removeAttribute(attr.name);
      }
    }
  });
  if (!svg.getAttribute("viewBox")) {
    const w = parseFloat(svg.getAttribute("width") ?? "");
    const h = parseFloat(svg.getAttribute("height") ?? "");
    if (w > 0 && h > 0) svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  }
  if (!svg.getAttribute("width")) svg.setAttribute("width", "512");
  if (!svg.getAttribute("height")) svg.setAttribute("height", "512");
  return new XMLSerializer().serializeToString(svg);
}

async function sniff(file: File): Promise<string | null> {
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const is = (...bytes: number[]) => bytes.every((b, i) => head[i] === b);
  if (is(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (is(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (is(0x52, 0x49, 0x46, 0x46) && head[8] === 0x57 && head[9] === 0x45) return "image/webp";
  return null;
}

/** Re-encodes raster logos to PNG (≤ 640px), stripping metadata. */
async function normalizeRaster(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new UploadError("That image couldn't be opened."));
      el.src = url;
    });
    const max = 640;
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new UploadError("Canvas isn't available.");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function utf8ToBase64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

/** Validates and prepares an uploaded logo. Returns a safe data URL. */
export async function prepareLogo(file: File): Promise<string> {
  if (file.size > MAX_LOGO_BYTES) {
    throw new UploadError("Logos must be 1 MB or smaller.");
  }
  const isSvg = file.type === "image/svg+xml" || /\.svg$/i.test(file.name);
  if (isSvg) {
    const text = await file.text();
    if (!/<svg[\s>]/i.test(text)) throw new UploadError("That file isn't a valid SVG.");
    const safe = sanitizeSvg(text);
    return `data:image/svg+xml;base64,${utf8ToBase64(safe)}`;
  }
  const sniffed = await sniff(file);
  if (!sniffed || !RASTER_TYPES.includes(sniffed)) {
    throw new UploadError("Upload a PNG, JPG, WebP or SVG image.");
  }
  const dataUrl = await normalizeRaster(file);
  if (dataUrl.length > 2_000_000) throw new UploadError("That image is too detailed. Try a smaller file.");
  return dataUrl;
}
