import type { Design } from "./design";

/**
 * Composes the final artwork (frame, label, corner logo badge) around the
 * QR SVG produced by qr-code-styling. Pure string building, so it is fully
 * unit-testable and the same output feeds preview, SVG, PNG and PDF.
 */

export const LABEL_FONT =
  "'Geist', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export interface ComposeInput {
  qrSvg: string;
  /** Size of the square QR SVG in user units. */
  qrSize: number;
  /** Quiet-zone size in user units (for placing a corner badge). */
  margin: number;
  design: Design;
}

export interface Artwork {
  svg: string;
  width: number;
  height: number;
}

function stripProlog(svg: string): string {
  return svg
    .replace(/<\?xml[^>]*\?>/g, "")
    .replace(/<!DOCTYPE[^>]*>/gi, "")
    .trim();
}

/** Positions the qr-code-styling root <svg> inside our canvas. */
function placeSvg(svg: string, x: number, y: number, size: number): string {
  const inner = stripProlog(svg);
  return inner.replace(/^<svg\b([^>]*)>/, (_m, attrs: string) => {
    const cleaned = attrs.replace(/\s(x|y|width|height)="[^"]*"/g, "").replace(/\sxmlns(:xlink)?="[^"]*"/g, "");
    const hasViewBox = /viewBox=/.test(cleaned);
    return `<svg x="${x}" y="${y}" width="${size}" height="${size}"${hasViewBox ? "" : ` viewBox="0 0 ${size} ${size}"`}${cleaned}>`;
  });
}

function labelFontSize(text: string, width: number, base: number): number {
  const estimated = text.length * 0.62 * base; // average glyph width for a sans-serif at weight 600
  const max = width * 0.82;
  return estimated > max ? Math.max(base * 0.45, max / (text.length * 0.62)) : base;
}

function cornerBadge(input: ComposeInput): string {
  const { design, qrSize, margin } = input;
  const logo = design.logo;
  if (!logo || logo.position !== "bottom-right") return "";
  const s = Math.round(qrSize * logo.size * 0.8);
  const pad = Math.round((logo.padding / 100) * s * 2.5) + Math.round(s * 0.08);
  const x = qrSize - margin - s;
  const y = qrSize - margin - s;
  const plate = design.transparent ? "#ffffff" : design.background;
  const r = Math.round(s * 0.18);
  return [
    `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${r}" fill="${plate}"/>`,
    `<image x="${x + pad}" y="${y + pad}" width="${s - pad * 2}" height="${s - pad * 2}" preserveAspectRatio="xMidYMid meet" href="${escapeXml(logo.dataUrl)}"/>`,
  ].join("");
}

export function composeArtwork(input: ComposeInput): Artwork {
  const { design, qrSize: Q } = input;
  const frame = design.frame;
  const text = frame.text.trim();
  const badge = cornerBadge(input);
  const qrWithBadge = (x: number, y: number) =>
    placeSvg(input.qrSvg, x, y, Q) + (badge ? `<g transform="translate(${x} ${y})">${badge}</g>` : "");

  let width = Q;
  let height = Q;
  const parts: string[] = [];
  const panelFill = design.transparent ? "none" : design.background;

  const b = Math.round(Q * 0.04); // frame thickness
  const radius = frame.rounded ? Math.round(Q * 0.07) : 0;
  const innerRadius = frame.rounded ? Math.max(0, radius - b * 0.6) : 0;
  const band = Math.round(Q * 0.2); // label band height
  const baseFont = Math.round(Q * 0.085);

  const label = (cx: number, cy: number, color: string, w: number) => {
    if (!text) return "";
    const fs = labelFontSize(text, w, baseFont);
    return `<text x="${cx}" y="${cy}" fill="${color}" font-family="${escapeXml(LABEL_FONT)}" font-size="${fs.toFixed(1)}" font-weight="600" letter-spacing="${(fs * 0.06).toFixed(1)}" text-anchor="middle" dominant-baseline="central">${escapeXml(text)}</text>`;
  };

  switch (frame.style) {
    case "border": {
      width = Q + b * 2;
      height = Q + b * 2;
      parts.push(`<rect width="${width}" height="${height}" rx="${radius}" fill="${frame.color}"/>`);
      parts.push(
        `<rect x="${b}" y="${b}" width="${Q}" height="${Q}" rx="${innerRadius}" fill="${design.transparent ? "#ffffff" : design.background}"/>`,
      );
      parts.push(qrWithBadge(b, b));
      break;
    }
    case "label-bottom":
    case "label-top": {
      const bandH = text ? band : b;
      width = Q + b * 2;
      height = Q + b + bandH;
      const top = frame.style === "label-top";
      const qrY = top ? bandH : b;
      parts.push(`<rect width="${width}" height="${height}" rx="${radius}" fill="${frame.color}"/>`);
      parts.push(
        `<rect x="${b}" y="${qrY}" width="${Q}" height="${Q}" rx="${innerRadius}" fill="${design.transparent ? "#ffffff" : design.background}"/>`,
      );
      parts.push(qrWithBadge(b, qrY));
      const cy = top ? bandH / 2 + b * 0.25 : qrY + Q + bandH / 2 - b * 0.25;
      parts.push(label(width / 2, cy, frame.textColor, width));
      break;
    }
    case "caption": {
      const bandH = text ? Math.round(band * 0.8) : 0;
      width = Q;
      height = Q + bandH;
      if (panelFill !== "none") parts.push(`<rect width="${width}" height="${height}" fill="${panelFill}"/>`);
      parts.push(qrWithBadge(0, 0));
      parts.push(label(width / 2, Q + bandH / 2 - Q * 0.02, frame.color, width));
      break;
    }
    default: {
      parts.push(qrWithBadge(0, 0));
    }
  }

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    ...parts,
    "</svg>",
  ].join("");
  return { svg, width, height };
}
