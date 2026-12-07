import { expect, test } from "@playwright/test";
import { expectScannable } from "./helpers";

const LANDING: { path: string; field: string; heading: RegExp }[] = [
  { path: "/wifi-qr-code-generator", field: "Network name (SSID)", heading: /WiFi QR code generator/ },
  { path: "/url-qr-code-generator", field: "Website URL", heading: /URL QR code generator/ },
  { path: "/vcard-qr-code-generator", field: "First name", heading: /vCard QR code generator/ },
  { path: "/upi-qr-code-generator", field: "UPI ID", heading: /UPI QR code generator/ },
];

test.describe("landing pages", () => {
  for (const { path, field, heading } of LANDING) {
    test(`${path} opens the generator on its own type`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
      await expect(page.getByLabel(field)).toBeVisible();
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `https://qr.saisanith.in${path}`);
      await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toBeVisible();
    });
  }

  test("the WiFi landing page generates a scannable Wi-Fi code", async ({ page }) => {
    await page.goto("/wifi-qr-code-generator");
    await page.getByLabel("Network name (SSID)").fill("Cafe Guest");
    await page.getByLabel("Password", { exact: true }).fill("espresso2026");
    await expectScannable(page);
    const aside = page.getByRole("complementary", { name: "Preview and download" });
    await aside.getByRole("button", { name: /Encoded content/ }).click();
    await expect(aside.locator("pre")).toHaveText("WIFI:T:WPA;S:Cafe Guest;P:espresso2026;;");
  });

  test("the UPI landing page generates a scannable payment code", async ({ page }) => {
    await page.goto("/upi-qr-code-generator");
    await page.getByLabel("UPI ID").fill("asha@okicici");
    await page.getByLabel("Payee name").fill("Asha K");
    await expectScannable(page);
    const aside = page.getByRole("complementary", { name: "Preview and download" });
    await aside.getByRole("button", { name: /Encoded content/ }).click();
    await expect(aside.locator("pre")).toHaveText("upi://pay?pa=asha%40okicici&pn=Asha%20K&cu=INR");
  });

  test("the old /bulk URL redirects to the bulk generator", async ({ page }) => {
    await page.goto("/bulk");
    await expect(page).toHaveURL(/\/bulk-qr-code-generator$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bulk QR code generator");
  });
});

test.describe("crawlability", () => {
  test("robots.txt and sitemap.xml are valid and consistent", async ({ request }) => {
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Disallow: /api/");
    expect(robots).not.toMatch(/^Disallow: \/p$/m);
    expect(robots).toContain("Sitemap: https://qr.saisanith.in/sitemap.xml");

    const res = await request.get("/sitemap.xml");
    expect(res.headers()["content-type"]).toContain("xml");
    const xml = await res.text();
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs.length).toBeGreaterThanOrEqual(14);
    for (const loc of locs) {
      const path = new URL(loc).pathname;
      const page = await request.get(path, { maxRedirects: 0 });
      expect(page.status(), loc).toBe(200);
      const html = await page.text();
      expect(html, loc).not.toContain('name="robots" content="noindex');
      const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
      expect(canonical, loc).toBe(loc);
    }
  });

  test("private and utility pages are noindex", async ({ request }) => {
    for (const path of ["/p", "/dynamic/manage", "/unavailable", "/history"]) {
      const html = await (await request.get(path)).text();
      expect(html, path).toMatch(/<meta name="robots" content="noindex/);
    }
  });
});
