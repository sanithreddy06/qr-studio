import { describe, expect, it } from "vitest";
import { FILENAME_FIELD, autoMap, buildRows, parseCsv, templateCsv } from "@/lib/bulk/csv";
import { QR_TYPES, getType, isBulkCapable } from "@/lib/qr/registry";
import { roundTrip } from "./helpers";

describe("bulk CSV", () => {
  it("templates round-trip into valid rows for every bulk-capable type", () => {
    for (const type of QR_TYPES.filter(isBulkCapable)) {
      const parsed = parseCsv(templateCsv(type));
      const rows = buildRows(parsed, autoMap(parsed.headers, type), type);
      expect(rows, type.id).toHaveLength(1);
      expect(rows[0].ok, `${type.id}: ${JSON.stringify(rows[0].errors)}`).toBe(true);
      expect(roundTrip(rows[0].payload!)).toBe(rows[0].payload);
    }
  });

  it("maps headers by name or label, case-insensitively", () => {
    const type = getType("wifi");
    const mapping = autoMap(["Network name (SSID)", "PASSWORD", "security", "File Name"], type);
    expect(mapping).toEqual({
      ssid: "Network name (SSID)",
      password: "PASSWORD",
      security: "security",
      [FILENAME_FIELD]: "File Name",
    });
  });

  it("reports per-row validation errors and de-duplicates filenames", () => {
    const csv = "url,filename\r\nexample.com,site\r\njavascript:alert(1),bad\r\nexample.org,site\r\n";
    const type = getType("url");
    const parsed = parseCsv(csv);
    const rows = buildRows(parsed, autoMap(parsed.headers, type), type);
    expect(rows.map((r) => r.ok)).toEqual([true, false, true]);
    expect(rows[1].errors.url).toBeTruthy();
    expect(rows.map((r) => r.filename)).toEqual(["site", "bad", "site-2"]);
    expect(rows[0].payload).toBe("https://example.com");
  });

  it("handles quoted fields, BOMs, blank lines and unicode", () => {
    const csv = '﻿text\r\n"Hello, ""world"""\r\n\r\n"₹ చాయ్"\r\n';
    const type = getType("text");
    const parsed = parseCsv(csv);
    const rows = buildRows(parsed, autoMap(parsed.headers, type), type);
    expect(rows.map((r) => r.payload)).toEqual(['Hello, "world"', "₹ చాయ్"]);
  });

  it("parses booleans for switches", () => {
    const type = getType("calendar");
    const csv = "title,allDay,startDate\r\nHoliday,yes,2026-12-25\r\n";
    const parsed = parseCsv(csv);
    const rows = buildRows(parsed, autoMap(parsed.headers, type), type);
    expect(rows[0].ok).toBe(true);
    expect(rows[0].payload).toContain("DTSTART;VALUE=DATE:20261225");
  });

  it("caps very large files", () => {
    const csv = "text\r\n" + Array.from({ length: 1205 }, (_, i) => `row ${i}`).join("\r\n");
    const parsed = parseCsv(csv);
    expect(parsed.rows).toHaveLength(1000);
    expect(parsed.truncated).toBe(true);
  });
});
