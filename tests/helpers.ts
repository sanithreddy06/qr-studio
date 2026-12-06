import { buildMatrix, type ECLevel } from "@/lib/qr/matrix";
import { decodeRgba } from "@/lib/qr/decode";

/** Renders a payload to raw pixels (4px modules, 4-module quiet zone) and decodes it with ZXing. */
export function roundTrip(payload: string, level: ECLevel = "M"): string | null {
  const m = buildMatrix(payload, level);
  const scale = 4;
  const qz = 4;
  const size = (m.count + qz * 2) * scale;
  const data = new Uint8ClampedArray(size * size * 4).fill(255);
  for (let r = 0; r < m.count; r++) {
    for (let c = 0; c < m.count; c++) {
      if (!m.isDark(r, c)) continue;
      for (let y = 0; y < scale; y++) {
        for (let x = 0; x < scale; x++) {
          const p = (((r + qz) * scale + y) * size + (c + qz) * scale + x) * 4;
          data[p] = data[p + 1] = data[p + 2] = 0;
        }
      }
    }
  }
  return decodeRgba(data, size, size);
}
