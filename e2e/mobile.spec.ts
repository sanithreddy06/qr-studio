import { expect, test } from "@playwright/test";
import { expectScannable } from "./helpers";

test("mobile: full create flow without horizontal overflow", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Website URL").fill("qr.saisanith.in");
  await expectScannable(page);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await expect(page.getByRole("button", { name: "Download PNG" })).toBeVisible();
  for (const path of ["/bulk-qr-code-generator", "/wifi-qr-code-generator", "/upi-qr-code-generator", "/guides", "/guides/static-vs-dynamic-qr-codes", "/dynamic", "/history", "/privacy"]) {
    await page.goto(path);
    const o = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(o, path).toBeLessThanOrEqual(0);
  }
});
