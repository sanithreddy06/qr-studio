import qrcode from "qrcode-generator";
import { toUtf8ByteString } from "./encoders";

export type ECLevel = "L" | "M" | "Q" | "H";

export class CapacityError extends Error {
  constructor() {
    super("There's too much content to fit in a QR code at this error-correction level.");
    this.name = "CapacityError";
  }
}

/**
 * Builds the QR module matrix with the same generator qr-code-styling uses,
 * so we can size quiet zones exactly and report capacity problems early.
 */
export function buildMatrix(payload: string, level: ECLevel) {
  const qr = qrcode(0, level);
  try {
    qr.addData(toUtf8ByteString(payload), "Byte");
    qr.make();
  } catch {
    throw new CapacityError();
  }
  const count = qr.getModuleCount();
  return {
    count,
    version: (count - 17) / 4,
    isDark: (r: number, c: number) => qr.isDark(r, c),
  };
}
