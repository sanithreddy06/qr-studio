"use client";

import type { Artwork } from "@/lib/qr/compose";
import { canvasToBlob, rasterize } from "@/lib/qr/render";
import { slugify } from "@/lib/utils";

/** pdf-lib and its embedded fonts are large; load them only when a PDF is requested. */
const loadPdfLib = () => import("pdf-lib");

export type ExportFormat = "png" | "svg" | "pdf";

export const PAGE_SIZES = {
  a4: { label: "A4", width: 595.28, height: 841.89 },
  letter: { label: "US Letter", width: 612, height: 792 },
} as const;
export type PageSize = keyof typeof PAGE_SIZES;

const MM = 72 / 25.4; // PDF points per millimetre

/** e.g. qr-studio-wifi-home-network.png (pass a stamp to add a date suffix). */
export function buildFilename(base: string, ext: string, stamp?: string): string {
  const clean = slugify(base, 60) || "qr-code";
  return `qr-studio-${clean}${stamp ? `-${stamp}` : ""}.${ext}`;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5_000);
}

export function svgBlob(art: Artwork, pixelWidth?: number): Blob {
  let svg = art.svg;
  if (pixelWidth) {
    const h = Math.round((art.height / art.width) * pixelWidth);
    svg = svg.replace(/^<svg([^>]*?)width="[^"]*" height="[^"]*"/, `<svg$1width="${pixelWidth}" height="${h}"`);
  }
  return new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${svg}`], { type: "image/svg+xml" });
}

export async function pngBlob(art: Artwork, pixelWidth: number, transparent: boolean): Promise<Blob> {
  const canvas = await rasterize(art, pixelWidth, { background: transparent ? null : undefined });
  return canvasToBlob(canvas, "image/png");
}

async function pngBytes(art: Artwork, pixelWidth: number): Promise<Uint8Array> {
  const canvas = await rasterize(art, pixelWidth);
  const blob = await canvasToBlob(canvas, "image/png");
  return new Uint8Array(await blob.arrayBuffer());
}

/** Pixel width that gives ~600 dpi at a given printed width, capped for memory. */
function printPixels(widthMm: number): number {
  return Math.min(4096, Math.max(600, Math.round((widthMm / 25.4) * 600)));
}

export interface PdfOptions {
  page: PageSize;
  /** Printed width of each code in millimetres. */
  sizeMm: number;
  title?: string;
  caption?: string;
}

/** A single centred code on a print-ready page. */
export async function singlePdf(art: Artwork, opts: PdfOptions): Promise<Blob> {
  const { PDFDocument, StandardFonts, rgb } = await loadPdfLib();
  const pdf = await PDFDocument.create();
  pdf.setTitle(opts.title || "QR code");
  pdf.setCreator("QR Studio — qr.saisanith.in");
  pdf.setProducer("QR Studio");
  const { width: pw, height: ph } = PAGE_SIZES[opts.page];
  const page = pdf.addPage([pw, ph]);
  const maxW = pw - 30 * MM;
  const w = Math.min(opts.sizeMm * MM, maxW);
  const h = (art.height / art.width) * w;
  const png = await pdf.embedPng(await pngBytes(art, printPixels(w / MM)));
  const x = (pw - w) / 2;
  const y = (ph - h) / 2 + 10 * MM;
  page.drawImage(png, { x, y, width: w, height: h });
  if (opts.caption) {
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const text = toWinAnsi(opts.caption).slice(0, 90);
    const size = 10;
    const tw = font.widthOfTextAtSize(text, size);
    page.drawText(text, { x: (pw - tw) / 2, y: y - 9 * MM, size, font, color: rgb(0.35, 0.34, 0.32) });
  }
  return new Blob([(await pdf.save()) as BlobPart], { type: "application/pdf" });
}

export interface SheetItem {
  art: Artwork;
  label?: string;
}

export interface SheetOptions {
  page: PageSize;
  columns: number;
  showLabels: boolean;
  cutGuides: boolean;
  title?: string;
  onProgress?: (done: number, total: number) => void;
}

/** Standard 14 PDF fonts only support WinAnsi; replace anything else. */
function toWinAnsi(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\x20-\x7e\xa0-\xff]/g, "?");
}

/** A grid of codes, paginated, with optional labels and cut guides. */
export async function sheetPdf(items: SheetItem[], opts: SheetOptions): Promise<Blob> {
  const { PDFDocument, StandardFonts, rgb } = await loadPdfLib();
  const pdf = await PDFDocument.create();
  pdf.setTitle(opts.title || "QR sheet");
  pdf.setCreator("QR Studio — qr.saisanith.in");
  pdf.setProducer("QR Studio");
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const { width: pw, height: ph } = PAGE_SIZES[opts.page];
  const margin = 12 * MM;
  const cols = Math.max(1, Math.min(8, opts.columns));
  const cellW = (pw - margin * 2) / cols;
  const pad = Math.min(6 * MM, cellW * 0.08);
  const labelH = opts.showLabels ? 7 * MM : 0;
  const maxAspect = Math.max(...items.map((i) => i.art.height / i.art.width));
  const imgW = cellW - pad * 2;
  const cellH = imgW * maxAspect + pad * 2 + labelH;
  const rows = Math.max(1, Math.floor((ph - margin * 2) / cellH));
  const perPage = rows * cols;
  const px = printPixels(imgW / MM);

  let page = pdf.addPage([pw, ph]);
  for (let i = 0; i < items.length; i++) {
    if (i > 0 && i % perPage === 0) page = pdf.addPage([pw, ph]);
    const slot = i % perPage;
    const col = slot % cols;
    const row = Math.floor(slot / cols);
    const cx = margin + col * cellW;
    const cy = ph - margin - (row + 1) * cellH;
    const { art, label } = items[i];
    const h = (art.height / art.width) * imgW;
    const png = await pdf.embedPng(await pngBytes(art, px));
    page.drawImage(png, { x: cx + pad, y: cy + labelH + pad + (imgW * maxAspect - h), width: imgW, height: h });
    if (opts.showLabels && label) {
      let text = toWinAnsi(label);
      const size = 8;
      if (font.widthOfTextAtSize(text, size) > imgW) {
        while (text.length > 1 && font.widthOfTextAtSize(`${text}...`, size) > imgW) text = text.slice(0, -1);
        text = `${text}...`;
      }
      const tw = font.widthOfTextAtSize(text, size);
      page.drawText(text, { x: cx + (cellW - tw) / 2, y: cy + pad, size, font, color: rgb(0.3, 0.3, 0.3) });
    }
    if (opts.cutGuides) {
      page.drawRectangle({
        x: cx,
        y: cy,
        width: cellW,
        height: cellH,
        borderColor: rgb(0.82, 0.81, 0.79),
        borderWidth: 0.4,
        borderDashArray: [2, 2],
      });
    }
    opts.onProgress?.(i + 1, items.length);
  }
  return new Blob([(await pdf.save()) as BlobPart], { type: "application/pdf" });
}
