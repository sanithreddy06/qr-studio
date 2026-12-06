import { PDFDocument } from "pdf-lib";
import { expect, test } from "@playwright/test";
import { chooseType, decodeFile, download, expectScannable, freshStudio, pixels } from "./helpers";

test.describe("studio", () => {
  test.beforeEach(async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    (page as unknown as { __errors: string[] }).__errors = errors;
    await freshStudio(page);
  });

  test.afterEach(async ({ page }) => {
    const errors = (page as unknown as { __errors: string[] }).__errors;
    expect(errors, "no console errors or CSP violations").toEqual([]);
  });

  test("website QR renders, verifies and exports working PNG, SVG and PDF", async ({ page }) => {
    await page.getByLabel("Website URL").fill("qr.saisanith.in/hello");
    await expectScannable(page);

    const png = await download(page, () => page.getByRole("button", { name: "Download PNG" }).click());
    expect(png.download.suggestedFilename()).toMatch(/^qr-studio-url-qr-saisanith-in\.png$/);
    const p = await pixels(page, png.buffer, "image/png");
    expect(p.naturalWidth).toBe(2048);
    expect(await decodeFile(page, png.buffer, "image/png")).toBe("https://qr.saisanith.in/hello");

    await page.getByRole("radio", { name: "SVG" }).click();
    const svg = await download(page, () => page.getByRole("button", { name: "Download SVG" }).click());
    expect(svg.buffer.toString("utf8")).toMatch(/^<\?xml[^>]+>\n<svg/);
    expect(await decodeFile(page, svg.buffer, "image/svg+xml")).toBe("https://qr.saisanith.in/hello");

    await page.getByRole("radio", { name: "PDF" }).click();
    const pdf = await download(page, () => page.getByRole("button", { name: "Download PDF" }).click());
    expect(pdf.buffer.subarray(0, 5).toString()).toBe("%PDF-");
    const doc = await PDFDocument.load(pdf.buffer);
    expect(doc.getPageCount()).toBe(1);
    expect(Math.round(doc.getPage(0).getWidth())).toBe(595); // A4

    // Downloads land in history
    await page.goto("/history");
    await expect(page.getByText("qr.saisanith.in").first()).toBeVisible();
  });

  test("custom PNG sizes and transparent exports", async ({ page }) => {
    await page.getByLabel("Website URL").fill("example.com");
    await expectScannable(page);
    await page.getByLabel("Transparent", { exact: true }).click();
    await page.getByRole("combobox", { name: "Size" }).click();
    await page.getByRole("option", { name: "Custom…" }).click();
    await page.getByLabel("Width (px)").fill("777");
    const png = await download(page, () => page.getByRole("button", { name: "Download PNG" }).click());
    const p = await pixels(page, png.buffer, "image/png");
    expect(p.naturalWidth).toBe(777);
    expect(p.transparentPixels).toBeGreaterThan(p.naturalWidth * p.naturalHeight * 0.3);
    expect(await decodeFile(page, png.buffer, "image/png")).toBe("https://example.com");
  });

  test("validation messages and blocked schemes", async ({ page }) => {
    const field = page.getByLabel("Website URL");
    await field.fill("javascript:alert(1)");
    await field.blur();
    await expect(page.locator('p[role="alert"]')).toContainText("valid web address");
    await expect(page.getByRole("button", { name: "Download PNG" })).toBeDisabled();

    await chooseType(page, "Wi-Fi");
    await page.getByLabel("Network name (SSID)").fill("Studio");
    const pw = page.getByLabel("Password", { exact: true });
    await pw.fill("short");
    await pw.blur();
    await expect(page.locator('p[role="alert"]')).toContainText("at least 8 characters");
    await pw.fill("long enough pass");
    await expectScannable(page);
    await page.getByRole("button", { name: /Encoded content/ }).click();
    await expect(page.locator("pre")).toHaveText("WIFI:T:WPA;S:Studio;P:long enough pass;;");
  });

  test("structured types encode correctly through the UI", async ({ page }) => {
    await chooseType(page, "Contact card");
    await page.getByLabel("First name").fill("Sai");
    await page.getByLabel("Last name").fill("Sanith");
    await page.getByLabel("Mobile").fill("+91 98765 43210");
    await page.getByLabel("Email").fill("hi@example.com");
    await expectScannable(page);
    await page.getByRole("button", { name: /Encoded content/ }).click();
    await expect(page.locator("pre")).toContainText("BEGIN:VCARD");
    await expect(page.locator("pre")).toContainText("TEL;TYPE=CELL:+919876543210");

    await chooseType(page, "UPI payment");
    await page.getByLabel("UPI ID").fill("sanith@okaxis");
    await page.getByLabel("Payee name").fill("Sai Sanith");
    await page.getByLabel(/Amount/).fill("250");
    await expectScannable(page);
    await page.getByRole("button", { name: /Encoded content/ }).click();
    await expect(page.locator("pre")).toHaveText("upi://pay?pa=sanith%40okaxis&pn=Sai%20Sanith&am=250.00&cu=INR");
  });

  test("multiple links hosted page round-trips", async ({ page, context }) => {
    await chooseType(page, "Multiple links");
    await page.getByLabel("Page title").fill("Sai Sanith");
    await page.getByLabel("Label 1").fill("Portfolio");
    await page.getByLabel("URL 1").fill("saisanith.in");
    await page.getByLabel("Label 2").fill("GitHub");
    await page.getByLabel("URL 2").fill("github.com/sanithreddy06");
    await page.getByRole("button", { name: "Add link" }).click();
    await page.getByLabel("Label 3").fill("QR Studio");
    await page.getByLabel("URL 3").fill("qr.saisanith.in");
    await expectScannable(page);
    const [hosted] = await Promise.all([
      context.waitForEvent("page"),
      page.getByRole("link", { name: /Preview the hosted page/ }).click(),
    ]);
    await expect(hosted.getByRole("heading", { name: "Sai Sanith" })).toBeVisible();
    await expect(hosted.getByRole("link", { name: /GitHub/ })).toHaveAttribute(
      "href",
      "https://github.com/sanithreddy06",
    );
    await expect(hosted.getByRole("link")).toHaveCount(4); // 3 links + "Made with QR Studio"
  });

  test("templates and design options stay scannable", async ({ page }) => {
    await page.getByLabel("Website URL").fill("qr.saisanith.in");
    for (const name of ["Soft", "Dots", "Ink", "Ocean", "Ember", "Forest", "Scan badge", "Night", "Classic"]) {
      await page.getByRole("button", { name: `Apply ${name} template` }).click();
      await expectScannable(page);
    }
    // Frame with label
    await page.getByRole("tab", { name: "Frame" }).click();
    await page.getByRole("radio", { name: "Label below" }).click();
    await page.getByLabel("Scan label").fill("SCAN FOR MENU");
    await expectScannable(page);
    // Gradient
    await page.getByRole("tab", { name: "Colours" }).click();
    await page.getByLabel("Gradient").click();
    await expectScannable(page);
    // Error correction
    await page.getByRole("tab", { name: "Advanced" }).click();
    await page.getByRole("radio", { name: "H", exact: true }).click();
    await expect(page.getByText("v3 · H").or(page.getByText(/v\d+ · H/))).toBeVisible();
    await expectScannable(page);
    // Reset
    await page.getByRole("button", { name: "Reset design" }).click();
    await expect(page.getByText(/v\d+ · M/)).toBeVisible();
  });

  test("low contrast is flagged, inverted colours warned", async ({ page }) => {
    await page.getByLabel("Website URL").fill("example.com");
    await expectScannable(page);
    await page.getByRole("tab", { name: "Colours" }).click();
    const fg = page.getByLabel("Foreground", { exact: true });
    await fg.fill("#E6E3DD");
    await fg.press("Enter");
    await expect(page.getByRole("status").filter({ hasText: /Won't scan reliably|low contrast/ })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText(/Contrast is 1\.\d:1/)).toBeVisible();
    // Unreadable designs require confirmation before download
    const status = await page
      .getByRole("status")
      .filter({ hasText: /Won't scan/ })
      .count();
    if (status) {
      await page.getByRole("button", { name: "Download PNG" }).click();
      await expect(page.getByRole("dialog", { name: "This code may not scan" })).toBeVisible();
      await page.getByRole("button", { name: "Keep editing" }).click();
    }
  });

  test("logo uploads: PNG works, malicious SVG is sanitised", async ({ page }) => {
    await page.getByLabel("Website URL").fill("qr.saisanith.in");
    await page.getByRole("tab", { name: "Logo" }).click();
    await page.locator('input[type="file"]').setInputFiles("e2e/fixtures/logo.png");
    await expect(page.getByRole("button", { name: "Remove logo" })).toBeVisible();
    await expect(page.getByText(/v\d+ · H/)).toBeVisible();
    await expectScannable(page);
    await page.getByRole("radio", { name: "Corner badge" }).click();
    await expectScannable(page);

    await page.getByRole("button", { name: "Remove logo" }).click();
    await page.locator('input[type="file"]').setInputFiles("e2e/fixtures/evil.svg");
    await expect(page.getByRole("button", { name: "Remove logo" })).toBeVisible();
    await expect(page.getByTestId("qr-preview")).toHaveAttribute("src", /image%2Fsvg%2Bxml%3Bbase64/);
    await expectScannable(page);
    const svg = await download(page, async () => {
      await page.getByRole("radio", { name: "SVG" }).click();
      await page.getByRole("button", { name: "Download SVG" }).click();
    });
    const text = svg.buffer.toString("utf8");
    const embedded = [...text.matchAll(/data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)/g)].map((m) =>
      Buffer.from(m[1], "base64").toString("utf8"),
    );
    expect(embedded.length).toBeGreaterThan(0);
    for (const logo of embedded) {
      expect(logo).not.toMatch(/<script|onload|onclick|foreignObject|javascript:|example\.com\/tracker/i);
      expect(logo).toContain("<circle");
    }
    expect(await page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned)).toBeUndefined();
  });

  test("rejects oversized and non-image logo files", async ({ page }) => {
    await page.getByLabel("Website URL").fill("example.com");
    await page.getByRole("tab", { name: "Logo" }).click();
    await page
      .locator('input[type="file"]')
      .setInputFiles({ name: "fake.png", mimeType: "image/png", buffer: Buffer.from("not an image") });
    await expect(page.getByText("Upload a PNG, JPG, WebP or SVG image.")).toBeVisible();
    await page
      .locator('input[type="file"]')
      .setInputFiles({ name: "big.png", mimeType: "image/png", buffer: Buffer.alloc(1024 * 1024 + 10) });
    await expect(page.getByText("Logos must be 1 MB or smaller.")).toBeVisible();
  });

  test("presets are saved locally and reusable", async ({ page }) => {
    await page.getByLabel("Website URL").fill("example.com");
    await page.getByRole("button", { name: "Apply Ember template" }).click();
    await page.getByRole("button", { name: "Save preset" }).click();
    await page.getByLabel("Preset name").fill("Brand red");
    await page.getByRole("button", { name: "Save preset" }).last().click();
    await expect(page.getByRole("button", { name: "Apply preset Brand red" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: "Apply preset Brand red" })).toBeVisible();
  });

  test("history entries reopen in the studio", async ({ page }) => {
    await chooseType(page, "Plain text");
    await page.getByLabel("Text", { exact: true }).fill("Hello from history ₹ చాయ్");
    await expectScannable(page);
    await download(page, () => page.getByRole("button", { name: "Download PNG" }).click());
    await page.getByLabel("Text", { exact: true }).fill("something else");
    await page.goto("/history");
    await page.getByRole("button", { name: "Edit in studio" }).first().click();
    await expect(page.getByLabel("Text", { exact: true })).toHaveValue("Hello from history ₹ చాయ్");
    await expectScannable(page);
  });

  test("keyboard: type picker and form are reachable", async ({ page }) => {
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
    const wifi = page.getByRole("radio", { name: /^Wi-Fi/ });
    await wifi.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByLabel("Network name (SSID)")).toBeVisible();
  });
});
