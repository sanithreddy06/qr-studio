import { describe, expect, it } from "vitest";
import {
  buildIcsFile,
  cleanPhone,
  encodeGeo,
  encodeMailto,
  encodeSms,
  encodeTel,
  encodeUpi,
  encodeVCard,
  encodeVEvent,
  encodeWhatsApp,
  encodeWifi,
  escapeMeCard,
  parseLocalDateTime,
  toUtf8ByteString,
} from "@/lib/qr/encoders";
import { roundTrip } from "./helpers";

describe("Wi-Fi", () => {
  it("encodes WPA networks in the ZXing WIFI: format", () => {
    expect(encodeWifi({ ssid: "Home", password: "secret123", security: "WPA" })).toBe(
      "WIFI:T:WPA;S:Home;P:secret123;;",
    );
  });
  it("escapes reserved characters", () => {
    expect(escapeMeCard('a;b,c:d\\e"f')).toBe('a\\;b\\,c\\:d\\\\e\\"f');
    expect(encodeWifi({ ssid: "Café;1", password: "p:a,ss;", security: "WPA" })).toBe(
      "WIFI:T:WPA;S:Café\\;1;P:p\\:a\\,ss\\;;;",
    );
  });
  it("marks hidden networks and omits passwords for open networks", () => {
    expect(encodeWifi({ ssid: "Secret", password: "ignored", security: "nopass", hidden: true })).toBe(
      "WIFI:T:nopass;S:Secret;H:true;;",
    );
  });
});

describe("vCard", () => {
  it("produces a valid vCard 3.0 with CRLF line endings and escaping", () => {
    const card = encodeVCard({
      firstName: "Sai",
      lastName: "Sanith",
      organization: "QR, Studio",
      mobile: "+91 98765-43210",
      email: "hi@example.com",
      note: "Line one\nLine; two",
    });
    const lines = card.split("\r\n");
    expect(lines[0]).toBe("BEGIN:VCARD");
    expect(lines[1]).toBe("VERSION:3.0");
    expect(lines).toContain("N:Sanith;Sai;;;");
    expect(lines).toContain("FN:Sai Sanith");
    expect(lines).toContain("ORG:QR\\, Studio");
    expect(lines).toContain("TEL;TYPE=CELL:+919876543210");
    expect(lines).toContain("NOTE:Line one\\nLine\\; two");
    expect(lines.at(-1)).toBe("END:VCARD");
  });
  it("falls back to the organisation for FN", () => {
    expect(encodeVCard({ organization: "Acme" })).toContain("FN:Acme");
  });
});

describe("communication", () => {
  it("cleans phone numbers", () => {
    expect(cleanPhone(" +1 (555) 010-9999 ")).toBe("+15550109999");
    expect(encodeTel("98765 43210")).toBe("tel:9876543210");
  });
  it("builds SMSTO payloads", () => {
    expect(encodeSms("+91 98765 43210", "Hi there")).toBe("SMSTO:+919876543210:Hi there");
    expect(encodeSms("+91 98765 43210")).toBe("SMSTO:+919876543210");
  });
  it("builds mailto links with encoded params", () => {
    expect(encodeMailto({ to: "a@b.co", subject: "Hello & welcome", body: "Line 1\nLine 2" })).toBe(
      "mailto:a@b.co?subject=Hello%20%26%20welcome&body=Line%201%0ALine%202",
    );
    expect(encodeMailto({ to: "a@b.co" })).toBe("mailto:a@b.co");
  });
  it("builds wa.me links", () => {
    expect(encodeWhatsApp("+91 98765 43210", "Hi! 👋")).toBe("https://wa.me/919876543210?text=Hi!%20%F0%9F%91%8B");
  });
});

describe("UPI", () => {
  it("builds an NPCI upi://pay URI", () => {
    expect(encodeUpi({ vpa: "sanith@okaxis", name: "Sai Sanith", amount: "250", note: "Coffee & cake" })).toBe(
      "upi://pay?pa=sanith%40okaxis&pn=Sai%20Sanith&am=250.00&cu=INR&tn=Coffee%20%26%20cake",
    );
  });
  it("omits the amount when it's empty", () => {
    expect(encodeUpi({ vpa: "a@b", name: "X" })).toBe("upi://pay?pa=a%40b&pn=X&cu=INR");
  });
});

describe("location", () => {
  it("formats coordinates", () => {
    expect(encodeGeo(17.36163333, 78.4747, "geo")).toBe("geo:17.361633,78.4747");
    expect(encodeGeo(-33.8, 151.2, "maps")).toBe("https://www.google.com/maps/search/?api=1&query=-33.8%2C151.2");
  });
});

describe("calendar", () => {
  it("encodes a timed VEVENT in UTC", () => {
    const start = parseLocalDateTime("2026-12-20T18:00")!; // IST in tests
    const end = parseLocalDateTime("2026-12-20T21:00")!;
    const ev = encodeVEvent({ title: "Launch, party", start, end, location: "Hyderabad; India" });
    expect(ev.split("\r\n")).toEqual([
      "BEGIN:VEVENT",
      "SUMMARY:Launch\\, party",
      "DTSTART:20261220T123000Z",
      "DTEND:20261220T153000Z",
      "LOCATION:Hyderabad\\; India",
      "END:VEVENT",
    ]);
  });
  it("uses exclusive DATE end values for all-day events", () => {
    const d = parseLocalDateTime("2026-12-31")!;
    const ev = encodeVEvent({ title: "NYE", start: d, end: d, allDay: true });
    expect(ev).toContain("DTSTART;VALUE=DATE:20261231");
    expect(ev).toContain("DTEND;VALUE=DATE:20270101");
  });
  it("wraps events in a VCALENDAR for .ics downloads", () => {
    const d = parseLocalDateTime("2026-12-20T18:00")!;
    const ics = buildIcsFile({ title: "X", start: d, end: d }, "abc@qr");
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0")).toBe(true);
    expect(ics).toContain("UID:abc@qr");
    expect(ics.trim().endsWith("END:VCALENDAR")).toBe(true);
  });
});

describe("UTF-8 byte encoding", () => {
  it("turns text into a UTF-8 byte string", () => {
    expect(toUtf8ByteString("₹")).toBe("\xe2\x82\xb9");
  });
  it("round-trips non-Latin text through a real QR decode", () => {
    for (const s of ["₹250 — చాయ్", "こんにちは", "Emoji 🎉👋", "Ünïcödé"]) {
      expect(roundTrip(s)).toBe(s);
    }
  });
});
