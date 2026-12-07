import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";
import { expect, test } from "@playwright/test";
import { decodeFile, download } from "./helpers";

test("bulk CSV → ZIP of PNGs and printable PDF sheet", async ({ page }) => {
  await page.goto("/bulk-qr-code-generator");
  await page.locator('input[type="file"]').setInputFiles("e2e/fixtures/urls.csv");
  await expect(page.getByText("3 ready")).toBeVisible();
  await expect(page.getByText("1 with problems (skipped)")).toBeVisible();

  const zip = await download(page, () => page.getByRole("button", { name: "Generate 3 codes" }).click());
  const archive = await JSZip.loadAsync(zip.buffer);
  const pngs = Object.keys(archive.files).filter((f) => f.endsWith(".png"));
  expect(pngs.map((f) => f.split("/").pop()).sort()).toEqual(["menu.png", "source-code.png", "studio.png"]);
  const index = await archive.file(/index\.csv$/)[0].async("string");
  expect(index).toContain("https://github.com/sanithreddy06/qr-studio");
  const studio = await archive.file(/studio\.png$/)[0].async("nodebuffer");
  expect(await decodeFile(page, studio, "image/png")).toBe("https://qr.saisanith.in");

  await page.getByRole("radio", { name: "PDF sheet" }).click();
  const pdf = await download(page, () => page.getByRole("button", { name: "Generate 3 codes" }).click());
  const doc = await PDFDocument.load(pdf.buffer);
  expect(doc.getPageCount()).toBe(1);
});

test("bulk template downloads for the selected type", async ({ page }) => {
  await page.goto("/bulk-qr-code-generator");
  const tpl = await download(page, () => page.getByRole("button", { name: "Download CSV template" }).click());
  expect(tpl.buffer.toString("utf8").split("\r\n")[0]).toBe("url,filename");
});

test("dynamic QR: create, redirect, edit, pause (requires configured backend)", async ({ page, request }) => {
  const status = await (await request.get("/api/dynamic/status")).json();
  await page.goto("/dynamic");
  if (!status.configured) {
    await expect(page.getByText("Dynamic codes aren't switched on here yet")).toBeVisible();
    test.skip(true, "Dynamic backend not configured in this environment");
    return;
  }
  await page.getByLabel("Destination URL").fill("javascript:alert(1)");
  await page.getByRole("button", { name: "Create dynamic code" }).click();
  await expect(page.locator('p[role="alert"]')).toContainText("Only http");

  await page.getByLabel("Destination URL").fill("example.com/first");
  await page.getByLabel(/Name/).fill("E2E table tent");
  await page.getByRole("button", { name: "Create dynamic code" }).click();
  const card = page.locator("article").filter({ hasText: "E2E table tent" });
  await expect(card).toBeVisible();
  const short = (await card.locator("button.font-mono").innerText()).trim();
  const slug = short.split("/r/")[1];

  const first = await request.get(`/r/${slug}`, { maxRedirects: 0 });
  expect(first.headers()["location"]).toBe("https://example.com/first");

  const dest = card.getByLabel("Destination");
  await dest.fill("example.org/second");
  await card.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Destination updated")).toBeVisible();
  const second = await request.get(`/r/${slug}`, { maxRedirects: 0 });
  expect(second.headers()["location"]).toBe("https://example.org/second");

  await card.getByRole("button", { name: "Pause" }).click();
  await expect(card.getByText("Paused")).toBeVisible();
  const paused = await request.get(`/r/${slug}`, { maxRedirects: 0 });
  expect(paused.headers()["location"]).toContain("/unavailable?reason=disabled");

  await card.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete code" }).click();
  await expect(card).toHaveCount(0);
});
