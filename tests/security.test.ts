import { describe, expect, it } from "vitest";
import { checkRedirectDestination, isAllowedCustomUri, normalizeWebUrl } from "@/lib/security/url";
import { decodeHostedDocument, encodeHostedDocument } from "@/lib/hosted/codec";

describe("normalizeWebUrl", () => {
  it("adds https to bare hosts and keeps explicit schemes", () => {
    expect(normalizeWebUrl("example.com")).toBe("https://example.com");
    expect(normalizeWebUrl("example.com:8080/x")).toBe("https://example.com:8080/x");
    expect(normalizeWebUrl("http://example.com")).toBe("http://example.com");
    expect(normalizeWebUrl("mailto:a@b.co")).toBe("mailto:a@b.co");
    expect(normalizeWebUrl("//cdn.example.com")).toBe("https://cdn.example.com");
  });
});

describe("custom URI allow-list", () => {
  it("blocks dangerous schemes", () => {
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "vbscript:x", "file:///c", "blob:https://x"]) {
      expect(isAllowedCustomUri(bad)).toBe(false);
    }
    expect(isAllowedCustomUri("java\u0000script:x")).toBe(false);
  });
  it("allows web and app links", () => {
    expect(isAllowedCustomUri("https://example.com")).toBe(true);
    expect(isAllowedCustomUri("spotify:track:1")).toBe(true);
    expect(isAllowedCustomUri("market://details?id=x")).toBe(true);
  });
});

describe("redirect destination policy", () => {
  const ok = (u: string) => checkRedirectDestination(u, { selfHosts: ["qr.saisanith.in"] }).ok;

  it("accepts public http(s) URLs", () => {
    expect(ok("https://example.com/page?x=1")).toBe(true);
    expect(ok("example.com")).toBe(true);
    expect(ok("http://8.8.8.8/")).toBe(true);
  });

  it("rejects non-web schemes", () => {
    expect(ok("javascript:alert(1)")).toBe(false);
    expect(ok("data:text/html,hi")).toBe(false);
    expect(ok("ftp://example.com")).toBe(false);
    expect(ok("mailto:a@b.co")).toBe(false);
  });

  it("rejects private, loopback and metadata addresses", () => {
    for (const u of [
      "http://localhost/",
      "http://127.0.0.1/",
      "http://2130706433/",
      "http://0x7f.1/",
      "http://10.0.0.5/",
      "http://172.16.0.1/",
      "http://192.168.1.1/",
      "http://169.254.169.254/latest/meta-data",
      "http://[::1]/",
      "http://[fd00::1]/",
      "http://[::ffff:127.0.0.1]/",
      "http://printer.local/",
      "http://service.internal/",
      "http://intranet/",
    ]) {
      expect(ok(u), u).toBe(false);
    }
  });

  it("rejects credentials, odd ports and redirect loops", () => {
    expect(ok("https://user:pass@example.com")).toBe(false);
    expect(ok("https://example.com:8443/")).toBe(false);
    expect(ok("https://qr.saisanith.in/r/abc123")).toBe(false);
    expect(ok("https://qr.saisanith.in/")).toBe(true);
  });

  it("rejects whitespace and overly long URLs", () => {
    expect(ok("https://exa mple.com")).toBe(false);
    expect(ok(`https://example.com/${"a".repeat(2100)}`)).toBe(false);
  });
});

describe("hosted page codec", () => {
  it("round-trips a document", () => {
    const encoded = encodeHostedDocument({
      t: "links",
      title: "Hello",
      links: [{ label: "Site", url: "https://example.com" }],
    });
    const decoded = decodeHostedDocument(`#${encoded}`);
    expect(decoded.ok && decoded.doc).toEqual({
      t: "links",
      title: "Hello",
      links: [{ label: "Site", url: "https://example.com" }],
    });
  });

  it("refuses unsafe links smuggled into a page", () => {
    const encoded = encodeHostedDocument({
      t: "links",
      title: "x",
      links: [{ label: "evil", url: "javascript:alert(1)" }],
    });
    expect(decodeHostedDocument(encoded).ok).toBe(false);
  });

  it("handles garbage input gracefully", () => {
    expect(decodeHostedDocument("").ok).toBe(false);
    expect(decodeHostedDocument("1.@@@").ok).toBe(false);
    expect(decodeHostedDocument("2.abc").ok).toBe(false);
  });
});
