// Renders the QR Studio mark (../public/brand/mark.svg) into Android launcher
// icons and splash screens. Run with `npm run assets` after changing the mark.
import sharp from "sharp";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const res = path.join(here, "../android/app/src/main/res");
const mark = readFileSync(path.join(here, "../../public/brand/mark.svg"));
const SPLASH_BG = "#faf9f7";

const png = (svg, size) => sharp(svg, { density: 1200 }).resize(size, size).png();
const blank = (w, h, background) => sharp({ create: { width: w, height: h, channels: 4, background } });

async function place(size, scale, background, file, round = false) {
  const inner = Math.round(size * scale);
  const icon = await png(mark, inner).toBuffer();
  let img = blank(size, size, background).composite([{ input: icon, gravity: "center" }]);
  if (round) {
    const mask = Buffer.from(`<svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}"/></svg>`);
    img = sharp(await img.png().toBuffer()).composite([{ input: mask, blend: "dest-in" }]);
  }
  await img.png().toFile(file);
}

const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const clear = { r: 0, g: 0, b: 0, alpha: 0 };
for (const [d, k] of Object.entries(densities)) {
  const dir = path.join(res, `mipmap-${d}`);
  // Legacy square icon: the mark's own rounded white card fills the canvas.
  await png(mark, Math.round(48 * k)).toFile(path.join(dir, "ic_launcher.png"));
  await place(Math.round(48 * k), 0.72, "#ffffff", path.join(dir, "ic_launcher_round.png"), true);
  // Adaptive foreground: 108dp canvas, mark kept inside the 66dp safe zone.
  await place(Math.round(108 * k), 0.6, clear, path.join(dir, "ic_launcher_foreground.png"));
}

// Splash: every existing splash.png keeps its size; the mark sits in the middle.
for (const dir of readdirSync(res).filter((d) => d.startsWith("drawable"))) {
  const file = path.join(res, dir, "splash.png");
  let meta;
  try {
    meta = await sharp(file).metadata();
  } catch {
    continue;
  }
  const side = Math.round(Math.min(meta.width, meta.height) * 0.28);
  const icon = await png(mark, side).toBuffer();
  const out = await blank(meta.width, meta.height, SPLASH_BG).composite([{ input: icon, gravity: "center" }]).png().toBuffer();
  await sharp(out).toFile(file);
}
console.log("Icons and splash screens written to", res);
