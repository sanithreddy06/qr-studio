import { readFileSync } from "node:fs";
import { expect, type Download, type Page } from "@playwright/test";
import { BinaryBitmap, DecodeHintType, HybridBinarizer, QRCodeReader, RGBLuminanceSource } from "@zxing/library";

export interface Pixels {
  width: number;
  height: number;
  naturalWidth: number;
  naturalHeight: number;
  data: number[];
  transparentPixels: number;
}

/** Rasterises an image file in the browser and returns its pixels. */
export async function pixels(page: Page, buffer: Buffer, mime: string, maxSize = 900): Promise<Pixels> {
  // Use a scratch page so the app page's navigation state can't interfere.
  const scratch = await page.context().newPage();
  try {
    return await scratch.evaluate(
      async ({ src, maxSize }) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const w = img.naturalWidth || 1000;
        const h = img.naturalHeight || 1000;
        // Count transparency at full size, but only ship a downscaled copy back to Node.
        const full = document.createElement("canvas");
        full.width = w;
        full.height = h;
        const fctx = full.getContext("2d")!;
        fctx.drawImage(img, 0, 0, w, h);
        const fdata = fctx.getImageData(0, 0, w, h).data;
        let transparentPixels = 0;
        for (let i = 3; i < fdata.length; i += 4) if (fdata[i] < 10) transparentPixels++;
        const scale = Math.min(1, maxSize / Math.max(w, h));
        const c = document.createElement("canvas");
        c.width = Math.round(w * scale);
        c.height = Math.round(h * scale);
        const ctx = c.getContext("2d")!;
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const data = ctx.getImageData(0, 0, c.width, c.height).data;
        return {
          width: c.width,
          height: c.height,
          naturalWidth: w,
          naturalHeight: h,
          data: Array.from(data),
          transparentPixels,
        };
      },
      { src: `data:${mime};base64,${buffer.toString("base64")}`, maxSize },
    );
  } finally {
    await scratch.close();
  }
}

/** Decodes a QR code from pixels with ZXing (composited on white). */
export function decodePixels(p: Pixels): string | null {
  const lum = new Uint8ClampedArray(p.width * p.height);
  for (let i = 0; i < lum.length; i++) {
    const a = p.data[i * 4 + 3] / 255;
    const r = p.data[i * 4] * a + 255 * (1 - a);
    const g = p.data[i * 4 + 1] * a + 255 * (1 - a);
    const b = p.data[i * 4 + 2] * a + 255 * (1 - a);
    lum[i] = (r * 299 + g * 587 + b * 114) / 1000;
  }
  try {
    const bitmap = new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(lum, p.width, p.height)));
    return new QRCodeReader().decode(bitmap, new Map([[DecodeHintType.TRY_HARDER, true]])).getText();
  } catch {
    return null;
  }
}

export async function decodeFile(page: Page, buffer: Buffer, mime: string): Promise<string | null> {
  return decodePixels(await pixels(page, buffer, mime));
}

export async function download(
  page: Page,
  action: () => Promise<unknown>,
): Promise<{ download: Download; buffer: Buffer }> {
  const [dl] = await Promise.all([page.waitForEvent("download"), action()]);
  const path = await dl.path();
  return { download: dl, buffer: readFileSync(path!) };
}

export async function expectScannable(page: Page) {
  await expect(page.getByRole("status").filter({ hasText: /Scannable|Scans on some phones/ })).toBeVisible({
    timeout: 20_000,
  });
}

export async function chooseType(page: Page, name: string) {
  await page.getByRole("searchbox", { name: "Search QR types" }).fill(name);
  await page
    .getByRole("radio", { name: new RegExp(`^${name}`) })
    .first()
    .click();
  await page.getByRole("searchbox", { name: "Search QR types" }).fill("");
}

export async function freshStudio(page: Page) {
  // Each test runs in a new browser context, so local storage starts empty.
  await page.goto("/");
  await expect(page.getByLabel("Website URL")).toBeVisible();
}
