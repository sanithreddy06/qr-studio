import { BinaryBitmap, DecodeHintType, HybridBinarizer, QRCodeReader, RGBLuminanceSource } from "@zxing/library";

/**
 * Decodes a QR code from RGBA pixels with ZXing. Transparent pixels are
 * composited onto `backdrop` (white by default) first, the way a printed or
 * on-screen code would be seen by a camera.
 */
export function decodeRgba(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  options: { invert?: boolean; backdrop?: number } = {},
): string | null {
  const backdrop = options.backdrop ?? 255;
  const lum = new Uint8ClampedArray(width * height);
  for (let i = 0, p = 0; i < lum.length; i++, p += 4) {
    const a = data[p + 3] / 255;
    const r = data[p] * a + backdrop * (1 - a);
    const g = data[p + 1] * a + backdrop * (1 - a);
    const b = data[p + 2] * a + backdrop * (1 - a);
    const y = (r * 299 + g * 587 + b * 114) / 1000;
    lum[i] = options.invert ? 255 - y : y;
  }
  const hints = new Map<DecodeHintType, unknown>([[DecodeHintType.TRY_HARDER, true]]);
  try {
    const source = new RGBLuminanceSource(lum, width, height);
    const bitmap = new BinaryBitmap(new HybridBinarizer(source));
    return new QRCodeReader().decode(bitmap, hints).getText();
  } catch {
    return null;
  }
}

export type ScanCheck =
  | { status: "ok"; text: string }
  | { status: "inverted"; text: string }
  | { status: "mismatch"; text: string }
  | { status: "unreadable" };

export function checkScan(data: Uint8ClampedArray, width: number, height: number, expected: string): ScanCheck {
  const direct = decodeRgba(data, width, height);
  if (direct !== null)
    return direct === expected ? { status: "ok", text: direct } : { status: "mismatch", text: direct };
  const inverted = decodeRgba(data, width, height, { invert: true });
  if (inverted !== null) {
    return inverted === expected ? { status: "inverted", text: inverted } : { status: "mismatch", text: inverted };
  }
  return { status: "unreadable" };
}
