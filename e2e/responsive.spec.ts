import { expect, test, type Page } from "@playwright/test";
import { expectScannable } from "./helpers";

/**
 * Layout guard: no page may scroll sideways or push visible content past the
 * screen edge, from a folded Galaxy Fold (280px) up to tablets in landscape.
 */
const VIEWPORTS = [
  { name: "Galaxy Fold folded", width: 280, height: 653 },
  { name: "iPhone SE (1st gen)", width: 320, height: 568 },
  { name: "iPhone 15", width: 390, height: 844 },
  { name: "Surface Duo single", width: 540, height: 720 },
  { name: "phone landscape", width: 568, height: 320 },
  { name: "Galaxy Fold unfolded", width: 712, height: 800 },
  { name: "iPad Mini portrait", width: 768, height: 1024 },
  { name: "Pixel Fold unfolded", width: 853, height: 900 },
  { name: "iPad landscape", width: 1024, height: 768 },
  { name: "Surface Duo spanned", width: 1114, height: 720 },
];

const PAGES = [
  "/",
  "/url-qr-code-generator",
  "/wifi-qr-code-generator",
  "/vcard-qr-code-generator",
  "/upi-qr-code-generator",
  "/bulk-qr-code-generator",
  "/dynamic",
  "/dynamic/manage",
  "/history",
  "/privacy",
  "/guides",
  "/guides/how-to-create-a-wifi-qr-code",
  "/guides/how-to-create-a-upi-qr-code",
  "/guides/static-vs-dynamic-qr-codes",
  "/guides/qr-code-for-business-card",
  "/guides/how-to-create-a-custom-qr-code",
  "/unavailable",
  "/this-page-does-not-exist",
];

/** Elements that stick out past the viewport edge without a scrolling or clipping ancestor. */
async function overflow(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const problems: string[] = [];
    if (document.documentElement.scrollWidth > vw) {
      problems.push(`page is ${document.documentElement.scrollWidth}px wide on a ${vw}px screen`);
    }
    const contained = (el: Element) => {
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        if (getComputedStyle(a).overflowX !== "visible") return true;
      }
      return false;
    };
    for (const el of document.body.querySelectorAll("*")) {
      if (el.classList.contains("sr-only") || el.closest("[data-sonner-toaster]")) continue;
      const r = el.getBoundingClientRect();
      if (r.width <= 1 || getComputedStyle(el).visibility === "hidden") continue;
      if ((r.right > vw + 0.5 || r.left < -0.5) && !contained(el)) {
        const text = (el.textContent ?? "").trim().slice(0, 40);
        problems.push(`<${el.tagName.toLowerCase()} class="${String(el.getAttribute("class")).slice(0, 60)}"> spans ${Math.round(r.left)}–${Math.round(r.right)}px "${text}"`);
        if (problems.length > 5) break;
      }
    }
    return problems;
  });
}

for (const vp of VIEWPORTS) {
  test.describe(`${vp.name} (${vp.width}×${vp.height})`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height }, hasTouch: vp.width < 1024 });

    test("every page fits the screen", async ({ page }) => {
      for (const path of PAGES) {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        expect(await overflow(page), path).toEqual([]);
      }
    });

    test("studio fits while creating and customising", async ({ page }) => {
      await page.goto("/");
      await page.getByLabel("Website URL").fill("qr.saisanith.in/a/very/long/path/that/keeps/going?utm_source=printed-flyer");
      await expectScannable(page);
      expect(await overflow(page), "filled").toEqual([]);
      for (const tab of ["Colours", "Logo", "Frame", "Advanced"]) {
        await page.getByRole("tab", { name: tab }).click();
        expect(await overflow(page), tab).toEqual([]);
      }
      await page.getByRole("radio", { name: "PDF" }).click();
      expect(await overflow(page), "PDF export").toEqual([]);
      await page.getByRole("button", { name: "Save preset" }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      const box = (await dialog.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
      expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("button", { name: /Download PDF/ })).toBeVisible();
    });
  });
}
