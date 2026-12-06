import Papa from "papaparse";
import { encodeValues, fileLabel, type QRTypeDef, type Values } from "@/lib/qr/registry";
import { slugify } from "@/lib/utils";

export const MAX_ROWS = 1000;
export const MAX_CSV_BYTES = 2 * 1024 * 1024;
export const FILENAME_FIELD = "__filename";

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

export function bulkFields(type: QRTypeDef) {
  return type.fields.filter((f) => f.kind !== "list");
}

function csvCell(value: unknown): string {
  const s = typeof value === "boolean" ? String(value) : String(value ?? "");
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** A ready-to-fill CSV template with one example row. */
export function templateCsv(type: QRTypeDef): string {
  const fields = bulkFields(type);
  const header = [...fields.map((f) => f.name), "filename"];
  const example = { ...type.defaults, ...type.example };
  const row = [...fields.map((f) => csvCell(example[f.name])), csvCell(slugify(type.label(example)) || "example")];
  return `${header.join(",")}\r\n${row.join(",")}\r\n`;
}

export interface ParsedCsv {
  headers: string[];
  rows: Record<string, string>[];
  truncated: boolean;
  errors: string[];
}

export function parseCsv(text: string): ParsedCsv {
  const result = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim(),
  });
  const headers = (result.meta.fields ?? []).filter((h) => h !== "");
  const rows = result.data.filter((r) => Object.values(r).some((v) => String(v ?? "").trim() !== ""));
  const errors = result.errors
    .filter((e) => e.code !== "UndetectableDelimiter")
    .slice(0, 5)
    .map((e) => (e.row !== undefined ? `Row ${e.row + 2}: ${e.message}` : e.message));
  return { headers, rows: rows.slice(0, MAX_ROWS), truncated: rows.length > MAX_ROWS, errors };
}

/** Maps each field to the CSV column with the closest-matching header. */
export function autoMap(headers: string[], type: QRTypeDef): Record<string, string> {
  const mapping: Record<string, string> = {};
  const used = new Set<string>();
  const find = (candidates: string[]) => headers.find((h) => !used.has(h) && candidates.includes(norm(h)));
  for (const f of bulkFields(type)) {
    const hit = find([norm(f.name), norm(f.label)]);
    if (hit) {
      mapping[f.name] = hit;
      used.add(hit);
    }
  }
  const fileHit = find(["filename", "file", "name", "label", "id"]);
  if (fileHit) mapping[FILENAME_FIELD] = fileHit;
  return mapping;
}

export interface BulkRow {
  index: number;
  ok: boolean;
  payload?: string;
  values: Values;
  errors: Record<string, string>;
  filename: string;
  label: string;
}

function parseBool(value: string): boolean {
  return ["true", "yes", "y", "1", "on"].includes(value.trim().toLowerCase());
}

export function buildRows(parsed: ParsedCsv, mapping: Record<string, string>, type: QRTypeDef): BulkRow[] {
  const fields = bulkFields(type);
  const seen = new Map<string, number>();
  return parsed.rows.map((row, index) => {
    const values: Values = { ...type.defaults };
    for (const f of fields) {
      const column = mapping[f.name];
      if (!column) continue;
      const raw = String(row[column] ?? "").trim();
      if (f.kind === "switch") values[f.name] = parseBool(raw);
      else if (f.kind === "select")
        values[f.name] = raw && f.options?.some((o) => o.value === raw) ? raw : raw || values[f.name];
      else values[f.name] = raw;
    }
    const result = encodeValues(type, values);
    const rawName = mapping[FILENAME_FIELD] ? String(row[mapping[FILENAME_FIELD]] ?? "") : "";
    let base = slugify(rawName, 60) || (result.ok ? fileLabel(type, result.values) : "") || `row-${index + 1}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    if (count > 0) base = `${base}-${count + 1}`;
    const label =
      rawName.trim() || (result.ok ? type.label(result.values).replace(/^[a-z-]+-/, "") : `Row ${index + 1}`);
    return result.ok
      ? { index, ok: true, payload: result.payload, values: result.values, errors: {}, filename: base, label }
      : { index, ok: false, values, errors: result.errors, filename: base, label };
  });
}
