import { describe, expect, it } from "vitest";
import { decodeHostedDocument } from "@/lib/hosted/codec";
import { QR_TYPES, encodeValues, getType } from "@/lib/qr/registry";
import { roundTrip } from "./helpers";

describe("every QR type", () => {
  for (const type of QR_TYPES) {
    it(`${type.id}: example validates, encodes and decodes from a real QR`, () => {
      const result = encodeValues(type, { ...type.defaults, ...type.example });
      if (!result.ok) throw new Error(`${type.id}: ${JSON.stringify(result.errors)}`);
      expect(result.payload.length).toBeGreaterThan(0);
      expect(roundTrip(result.payload, "M")).toBe(result.payload);
      if (type.output === "hosted") {
        expect(result.payload).toMatch(/^https:\/\/qr\.saisanith\.in\/p#1\./);
        const decoded = decodeHostedDocument(result.payload.split("#")[1]);
        expect(decoded.ok).toBe(true);
      }
    });

    it(`${type.id}: empty defaults are rejected with field errors`, () => {
      const result = encodeValues(type, type.defaults);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(Object.keys(result.errors).length).toBeGreaterThan(0);
    });
  }
});

describe("type specific validation", () => {
  const enc = (id: string, values: Record<string, unknown>) =>
    encodeValues(getType(id), { ...getType(id).defaults, ...values });

  it("normalises bare website addresses", () => {
    const r = enc("url", { url: "example.com/path?q=1" });
    expect(r.ok && r.payload).toBe("https://example.com/path?q=1");
  });

  it("rejects javascript: and data: URLs everywhere", () => {
    expect(enc("url", { url: "javascript:alert(1)" }).ok).toBe(false);
    expect(enc("custom", { uri: "javascript:alert(1)" }).ok).toBe(false);
    expect(enc("custom", { uri: "JaVaScRiPt:alert(1)" }).ok).toBe(false);
    expect(enc("custom", { uri: "data:text/html,<script>" }).ok).toBe(false);
    expect(enc("custom", { uri: "file:///etc/passwd" }).ok).toBe(false);
  });

  it("allows app deep links in custom URLs", () => {
    const r = enc("custom", { uri: "spotify:album:4aawyAB9vmqN3uQ7FjRGTy" });
    expect(r.ok && r.payload).toBe("spotify:album:4aawyAB9vmqN3uQ7FjRGTy");
  });

  it("resolves social handles and rejects foreign hosts", () => {
    const yt = enc("youtube", { profile: "@Google" });
    expect(yt.ok && yt.payload).toBe("https://www.youtube.com/@Google");
    const ig = enc("instagram", { profile: "instagram.com/natgeo" });
    expect(ig.ok && ig.payload).toBe("https://instagram.com/natgeo");
    const gh = enc("github", { profile: "vercel/next.js" });
    expect(gh.ok && gh.payload).toBe("https://github.com/vercel/next.js");
    expect(enc("instagram", { profile: "https://evil.example/instagram.com" }).ok).toBe(false);
  });

  it("validates Wi-Fi password rules", () => {
    expect(enc("wifi", { ssid: "Home", security: "WPA", password: "short" }).ok).toBe(false);
    expect(enc("wifi", { ssid: "Home", security: "nopass", password: "" }).ok).toBe(true);
    const hidden = enc("wifi-hidden", { ssid: "Hidden", security: "WPA", password: "longenough" });
    expect(hidden.ok && hidden.payload).toBe("WIFI:T:WPA;S:Hidden;P:longenough;H:true;;");
  });

  it("validates UPI IDs and amounts", () => {
    expect(enc("upi", { vpa: "not-a-vpa", name: "X" }).ok).toBe(false);
    expect(enc("upi", { vpa: "x@ybl", name: "X", amount: "12.345" }).ok).toBe(false);
    expect(enc("upi", { vpa: "x@ybl", name: "X", amount: "-5" }).ok).toBe(false);
    expect(enc("upi", { vpa: "x@ybl", name: "X", amount: "99.5" }).ok).toBe(true);
  });

  it("validates GPS ranges", () => {
    expect(enc("gps", { lat: "91", lng: "0", format: "maps" }).ok).toBe(false);
    expect(enc("gps", { lat: "12.9", lng: "181", format: "geo" }).ok).toBe(false);
    const r = enc("gps", { lat: "12.97", lng: "77.59", format: "geo" });
    expect(r.ok && r.payload).toBe("geo:12.97,77.59");
  });

  it("requires event end after start", () => {
    expect(enc("calendar", { title: "X", start: "2026-12-20T18:00", end: "2026-12-20T17:00" }).ok).toBe(false);
    const r = enc("calendar", { title: "X", start: "2026-12-20T18:00" });
    expect(r.ok && r.payload).toContain("DTEND:20261220T133000Z");
  });

  it("requires at least one link for app pages", () => {
    expect(enc("app", { name: "App" }).ok).toBe(false);
  });

  it("requires country code for WhatsApp", () => {
    expect(enc("whatsapp", { phone: "12345" }).ok).toBe(false);
  });

  it("accepts Google Place IDs and review links", () => {
    const r = enc("review", { placeId: "ChIJN1t_tDeuEmsRUsoyG83frY4" });
    expect(r.ok && r.payload).toBe("https://search.google.com/local/writereview?placeid=ChIJN1t_tDeuEmsRUsoyG83frY4");
    const link = enc("review", { placeId: "g.page/r/abc/review" });
    expect(link.ok && link.payload).toBe("https://g.page/r/abc/review");
  });
});
