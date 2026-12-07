import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { breadcrumbJsonLd, pageMetadata, serializeJsonLd } from "@/lib/seo";
import { GUIDE_PAGES, TOOL_PAGES } from "@/lib/site-pages";
import { QR_TYPES, getType, isBulkCapable } from "@/lib/qr/registry";

const ORIGIN = "https://qr.saisanith.in";

describe("sitemap", () => {
  const urls = sitemap().map((e) => e.url);

  it("lists only canonical-origin URLs, without duplicates", () => {
    expect(new Set(urls).size).toBe(urls.length);
    for (const u of urls) expect(u.startsWith(ORIGIN)).toBe(true);
  });

  it("includes the homepage, every tool page and every guide", () => {
    expect(urls).toContain(ORIGIN);
    for (const p of [...Object.values(TOOL_PAGES), ...Object.values(GUIDE_PAGES)]) {
      expect(urls).toContain(`${ORIGIN}${p.path}`);
    }
  });

  it("excludes private, utility, redirecting and API routes", () => {
    for (const path of ["/api", "/r/", "/p", "/dynamic/manage", "/unavailable", "/history", "/bulk"]) {
      expect(urls.filter((u) => u === `${ORIGIN}${path}` || u.startsWith(`${ORIGIN}${path}/`))).toEqual([]);
    }
  });
});

describe("robots.txt", () => {
  const rules = robots().rules;
  const rule = Array.isArray(rules) ? rules[0] : rules;
  const disallow = ([] as string[]).concat(rule.disallow ?? []);

  it("blocks machine endpoints and points to the sitemap", () => {
    expect(disallow).toEqual(expect.arrayContaining(["/api/", "/r/"]));
    expect(robots().sitemap).toBe(`${ORIGIN}/sitemap.xml`);
  });

  it("never blocks an indexable page by prefix (e.g. a '/p' rule would block /privacy)", () => {
    for (const { url } of sitemap()) {
      const path = new URL(url).pathname;
      for (const d of disallow) expect(path.startsWith(d), `${d} blocks ${path}`).toBe(false);
    }
  });
});

describe("page metadata", () => {
  it("gives each page its own canonical and social URL", () => {
    const m = pageMetadata({ title: "T", description: "D", path: "/wifi-qr-code-generator" });
    expect(m.alternates?.canonical).toBe("/wifi-qr-code-generator");
    expect((m.openGraph as { url?: string }).url).toBe("/wifi-qr-code-generator");
    expect(m.title).toBe("T");
  });

  it("supports absolute titles", () => {
    const m = pageMetadata({ title: "Home", description: "D", path: "/", absoluteTitle: true });
    expect(m.title).toEqual({ absolute: "Home" });
  });
});

describe("structured data", () => {
  it("cannot break out of its script tag", () => {
    const out = serializeJsonLd({ name: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("</script>");
    expect(JSON.parse(out).name).toBe("</script><script>alert(1)</script>");
  });

  it("builds absolute breadcrumb items in order", () => {
    const data = breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Guides", path: "/guides" },
    ]);
    expect(data.itemListElement.map((i) => [i.position, i.item])).toEqual([
      [1, ORIGIN],
      [2, `${ORIGIN}/guides`],
    ]);
  });
});

describe("landing pages only cover working features", () => {
  it("each single-type landing page maps to a real QR type", () => {
    for (const id of ["url", "wifi", "vcard", "upi"]) expect(getType(id).id).toBe(id);
  });

  it("the types named on the bulk page are bulk-capable", () => {
    for (const id of ["url", "wifi", "vcard", "upi", "text"]) {
      expect(isBulkCapable(QR_TYPES.find((t) => t.id === id)!)).toBe(true);
    }
  });
});
