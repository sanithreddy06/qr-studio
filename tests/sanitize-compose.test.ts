// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { composeArtwork, escapeXml } from "@/lib/qr/compose";
import {
  DEFAULT_DESIGN,
  TEMPLATES,
  applyTemplate,
  contrastRatio,
  contrastReport,
  normalizeDesign,
} from "@/lib/qr/design";
import { sanitizeSvg } from "@/lib/security/upload";

describe("SVG logo sanitising", () => {
  const evil = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" onload="alert(1)">
    <script>alert(2)</script>
    <foreignObject><iframe src="javascript:alert(3)"></iframe></foreignObject>
    <image href="https://tracker.example/pixel.png" width="10" height="10"/>
    <use href="https://evil.example/sprite.svg#x"/>
    <a href="javascript:alert(4)"><rect width="10" height="10"/></a>
    <circle cx="50" cy="50" r="40" fill="red" onclick="alert(5)"/>
  </svg>`;

  it("removes scripts, handlers, foreign content and external references", () => {
    const clean = sanitizeSvg(evil);
    expect(clean).not.toMatch(
      /script|onload|onclick|foreignObject|iframe|javascript:|tracker\.example|evil\.example|<use/i,
    );
    expect(clean).toContain("<circle");
    expect(clean).toMatch(/^<svg/);
  });

  it("adds a viewBox and size when missing", () => {
    const clean = sanitizeSvg(
      `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20"/></svg>`,
    );
    expect(clean).toContain('viewBox="0 0 40 20"');
  });

  it("rejects non-SVG content", () => {
    expect(() => sanitizeSvg("<html><body>hi</body></html>")).toThrow();
  });
});

describe("artwork composition", () => {
  const qrSvg = `<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000"><rect width="1000" height="1000"/></svg>`;

  it("leaves unframed codes square", () => {
    const art = composeArtwork({ qrSvg, qrSize: 1000, margin: 80, design: DEFAULT_DESIGN });
    expect([art.width, art.height]).toEqual([1000, 1000]);
    expect(art.svg).not.toContain("<?xml");
  });

  it("adds a label band and escapes label text", () => {
    const design = {
      ...DEFAULT_DESIGN,
      frame: { ...DEFAULT_DESIGN.frame, style: "label-bottom" as const, text: `<b>&"Scan"` },
    };
    const art = composeArtwork({ qrSvg, qrSize: 1000, margin: 80, design });
    expect(art.height).toBeGreaterThan(art.width);
    expect(art.svg).toContain("&lt;b&gt;&amp;&quot;Scan&quot;");
    expect(art.svg).not.toContain("<b>");
  });

  it("escapes XML", () => {
    expect(escapeXml(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&apos;&amp;&apos;&lt;/a&gt;");
  });
});

describe("design helpers", () => {
  it("computes WCAG contrast", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 0);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
  });

  it("flags inverted and low-contrast designs", () => {
    expect(contrastReport(DEFAULT_DESIGN).level).toBe("good");
    expect(contrastReport({ ...DEFAULT_DESIGN, foreground: "#ffffff", background: "#000000" }).inverted).toBe(true);
    expect(contrastReport({ ...DEFAULT_DESIGN, foreground: "#dddddd" }).level).toBe("poor");
  });

  it("every built-in template has good contrast", () => {
    for (const t of TEMPLATES) {
      expect(contrastReport(applyTemplate(DEFAULT_DESIGN, t)).level, t.id).toBe("good");
    }
  });

  it("normalises partial or corrupt saved designs", () => {
    expect(normalizeDesign({ dotsType: "dots" }).dotsType).toBe("dots");
    expect(normalizeDesign({ foreground: "javascript:alert(1)" })).toEqual(DEFAULT_DESIGN);
    expect(normalizeDesign(null)).toEqual(DEFAULT_DESIGN);
  });
});
