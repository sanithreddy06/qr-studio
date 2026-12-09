"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CircleAlert, CircleCheck, FileSpreadsheet, FileUp, LoaderCircle, Package } from "lucide-react";
import { toast } from "sonner";
import { TypeIcon } from "@/components/brand/type-icon";
import { Button } from "@/components/ui/button";
import {
  Label,
  Segmented,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from "@/components/ui/controls";
import { Textarea } from "@/components/ui/input";
import {
  FILENAME_FIELD,
  MAX_CSV_BYTES,
  MAX_ROWS,
  autoMap,
  buildRows,
  bulkFields,
  parseCsv,
  templateCsv,
  type ParsedCsv,
} from "@/lib/bulk/csv";
import { trackGeneration } from "@/lib/analytics/track";
import { PAGE_SIZES, downloadBlob, pngBlob, sheetPdf, svgBlob, type PageSize } from "@/lib/export/files";
import { DEFAULT_DESIGN, TEMPLATES, applyTemplate, type Design } from "@/lib/qr/design";
import { QR_TYPES, getType, isBulkCapable } from "@/lib/qr/registry";
import { renderArtwork, svgToDataUrl, type RenderResult } from "@/lib/qr/render";
import { listPresets, loadDesignDraft, type Preset } from "@/lib/storage/local";
import { cn, nextFrame, todayStamp } from "@/lib/utils";

const NONE = "__none";
const BULK_TYPES = QR_TYPES.filter(isBulkCapable);

function Step({
  n,
  title,
  children,
  description,
}: {
  n: number;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-4 shadow-card sm:p-5">
      <header className="mb-4 flex items-baseline gap-2.5">
        <span className="flex size-5 shrink-0 translate-y-[-1px] items-center justify-center rounded-full bg-foreground text-[11px] font-semibold text-white">
          {n}
        </span>
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em]">{title}</h2>
          {description && <p className="mt-0.5 text-[13px] text-muted-foreground">{description}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

export function BulkStudio({ eyebrow }: { eyebrow?: React.ReactNode } = {}) {
  const [typeId, setTypeId] = useState("url");
  const type = getType(typeId);
  const [parsed, setParsed] = useState<ParsedCsv | null>(null);
  const [sourceName, setSourceName] = useState("");
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasted, setPasted] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const [designSource, setDesignSource] = useState("studio");
  const [studioDesign, setStudioDesign] = useState<Design>(DEFAULT_DESIGN);
  const [presets, setPresets] = useState<Preset[]>([]);
  const [sampleRender, setSampleRender] = useState<{ payload: string; design: Design; url: string | null } | null>(
    null,
  );

  const [output, setOutput] = useState<"zip" | "pdf">("zip");
  const [zipFormat, setZipFormat] = useState<"png" | "svg">("png");
  const [pngSize, setPngSize] = useState("1024");
  const [page, setPage] = useState<PageSize>("a4");
  const [columns, setColumns] = useState("4");
  const [labels, setLabels] = useState(true);
  const [guides, setGuides] = useState(true);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const cancelRef = useRef(false);

  useEffect(() => {
    void loadDesignDraft().then((d) => d && setStudioDesign(d));
    void listPresets().then(setPresets);
  }, []);

  const design: Design = useMemo(() => {
    if (designSource === "studio") return studioDesign;
    if (designSource.startsWith("preset:"))
      return presets.find((p) => `preset:${p.id}` === designSource)?.design ?? DEFAULT_DESIGN;
    const t = TEMPLATES.find((x) => `template:${x.id}` === designSource);
    return t ? applyTemplate({ ...DEFAULT_DESIGN, logo: null }, t) : DEFAULT_DESIGN;
  }, [designSource, studioDesign, presets]);

  const rows = useMemo(() => (parsed ? buildRows(parsed, mapping, type) : []), [parsed, mapping, type]);
  const valid = rows.filter((r) => r.ok);
  const invalid = rows.length - valid.length;

  const firstPayload = valid[0]?.payload ?? null;
  const sample =
    firstPayload && sampleRender?.payload === firstPayload && sampleRender.design === design ? sampleRender.url : null;
  useEffect(() => {
    if (!firstPayload) return;
    let alive = true;
    renderArtwork(firstPayload, design)
      .then((art) => alive && setSampleRender({ payload: firstPayload, design, url: svgToDataUrl(art.svg) }))
      .catch(() => alive && setSampleRender({ payload: firstPayload, design, url: null }));
    return () => {
      alive = false;
    };
  }, [firstPayload, design]);

  const load = (text: string, name: string) => {
    const result = parseCsv(text);
    if (result.headers.length === 0 || result.rows.length === 0) {
      toast.error("That CSV has no rows. Make sure the first line contains column names.");
      return;
    }
    setParsed(result);
    setSourceName(name);
    setMapping(autoMap(result.headers, type));
    if (result.truncated) toast.warning(`Only the first ${MAX_ROWS} rows will be used.`);
  };

  const onFile = async (file?: File) => {
    if (!file) return;
    if (file.size > MAX_CSV_BYTES) {
      toast.error("CSV files must be 2 MB or smaller.");
      return;
    }
    if (!/\.(csv|txt|tsv)$/i.test(file.name) && !/csv|text\/plain/.test(file.type)) {
      toast.error("Upload a .csv file.");
      return;
    }
    load(await file.text(), file.name);
    if (fileRef.current) fileRef.current.value = "";
  };

  const changeType = (id: string) => {
    setTypeId(id);
    if (parsed) setMapping(autoMap(parsed.headers, getType(id)));
  };

  const downloadTemplate = () => {
    downloadBlob(
      new Blob([templateCsv(type)], { type: "text/csv;charset=utf-8" }),
      `qr-studio-${type.id}-template.csv`,
    );
  };

  const generate = async () => {
    if (valid.length === 0) return;
    cancelRef.current = false;
    setProgress({ done: 0, total: valid.length });
    try {
      const arts: { art: RenderResult; row: (typeof valid)[number] }[] = [];
      for (const row of valid) {
        if (cancelRef.current) throw new Error("cancelled");
        arts.push({ art: await renderArtwork(row.payload!, design), row });
        if (arts.length % 5 === 0) {
          setProgress({ done: Math.round(arts.length / 2), total: valid.length });
          await nextFrame();
        }
      }
      const stamp = todayStamp();
      if (output === "zip") {
        const JSZip = (await import("jszip")).default;
        const zip = new JSZip();
        const folder = zip.folder(`qr-studio-${type.id}-${stamp}`)!;
        const index: string[] = ["filename,label,content"];
        for (let i = 0; i < arts.length; i++) {
          if (cancelRef.current) throw new Error("cancelled");
          const { art, row } = arts[i];
          const name = `${row.filename}.${zipFormat}`;
          const blob = zipFormat === "svg" ? svgBlob(art) : await pngBlob(art, Number(pngSize), design.transparent);
          folder.file(name, blob);
          index.push([name, row.label, row.payload!].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","));
          setProgress({ done: Math.round(arts.length / 2 + (i + 1) / 2), total: valid.length });
          if (i % 4 === 0) await nextFrame();
        }
        folder.file("index.csv", `﻿${index.join("\r\n")}\r\n`);
        const blob = await zip.generateAsync({
          type: "blob",
          compression: "DEFLATE",
          compressionOptions: { level: 6 },
        });
        downloadBlob(blob, `qr-studio-${type.id}-${valid.length}-codes-${stamp}.zip`);
      } else {
        const blob = await sheetPdf(
          arts.map(({ art, row }) => ({ art, label: row.label })),
          {
            page,
            columns: Number(columns),
            showLabels: labels,
            cutGuides: guides,
            title: `QR Studio — ${type.name} sheet`,
            onProgress: (done) => setProgress({ done: Math.round(arts.length / 2 + done / 2), total: valid.length }),
          },
        );
        downloadBlob(blob, `qr-studio-${type.id}-sheet-${stamp}.pdf`);
      }
      trackGeneration("bulk", type.id, valid.length);
      toast.success(`Generated ${valid.length} QR code${valid.length === 1 ? "" : "s"}`);
    } catch (err) {
      if ((err as Error).message !== "cancelled") {
        console.error(err);
        toast.error("Generation failed. Try fewer rows or a smaller size.");
      } else {
        toast("Generation cancelled");
      }
    } finally {
      setProgress(null);
    }
  };

  const fields = bulkFields(type);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="mb-8 max-w-2xl">
        {eyebrow}
        <h1 className="text-[28px] font-semibold tracking-[-0.02em]">Bulk QR code generator</h1>
        <p className="mt-1.5 text-[14.5px] leading-relaxed text-muted-foreground">
          Turn a spreadsheet into hundreds of QR codes. Download them as a ZIP of PNG or SVG files, or as a printable
          PDF sheet. Everything runs in your browser.
        </p>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
          <Step n={1} title="Choose a type and get the template">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="grid flex-1 gap-1.5">
                <Label htmlFor="bulk-type">QR type</Label>
                <Select value={typeId} onValueChange={changeType}>
                  <SelectTrigger id="bulk-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-80">
                    {BULK_TYPES.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        <span className="inline-flex items-center gap-2">
                          <TypeIcon name={t.icon} className="size-3.5 text-muted-foreground" /> {t.name}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button variant="outline" onClick={downloadTemplate}>
                <FileSpreadsheet /> Download CSV template
              </Button>
            </div>
            <p className="mt-3 text-[12.5px] text-muted-foreground">
              Columns:{" "}
              <span className="font-mono text-foreground/80">
                {[...fields.map((f) => f.name), "filename"].join(", ")}
              </span>
            </p>
          </Step>

          <Step n={2} title="Add your data" description={`CSV with a header row · up to ${MAX_ROWS} rows · 2 MB`}>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv,.txt"
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              onChange={(e) => onFile(e.target.files?.[0])}
            />
            {!pasteOpen ? (
              <div className="grid gap-2">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    void onFile(e.dataTransfer.files?.[0]);
                  }}
                  className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border-strong bg-surface-muted/40 px-4 py-8 text-center transition-colors outline-none hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-accent/30"
                >
                  <span className="flex size-10 items-center justify-center rounded-full bg-surface shadow-soft">
                    <FileUp className="size-4" />
                  </span>
                  <span className="text-[13.5px] font-medium">
                    {sourceName ? `Loaded ${sourceName} · choose another` : "Upload a CSV file"}
                  </span>
                  <span className="text-[12px] text-muted-foreground">Drag and drop, or click to browse</span>
                </button>
                <Button variant="link" className="justify-self-center text-[13px]" onClick={() => setPasteOpen(true)}>
                  Or paste CSV text
                </Button>
              </div>
            ) : (
              <div className="grid gap-2">
                <Textarea
                  rows={6}
                  value={pasted}
                  onChange={(e) => setPasted(e.target.value)}
                  placeholder={templateCsv(type)}
                  className="font-mono text-[12.5px]"
                  aria-label="CSV text"
                />
                <div className="flex gap-2">
                  <Button onClick={() => load(pasted, "pasted data")} disabled={!pasted.trim()}>
                    Use this data
                  </Button>
                  <Button variant="ghost" onClick={() => setPasteOpen(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}
            {parsed && parsed.errors.length > 0 && (
              <ul className="mt-3 grid gap-1 rounded-lg bg-warning-soft px-3 py-2 text-[12.5px] text-warning">
                {parsed.errors.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            )}
          </Step>

          {parsed && (
            <Step n={3} title="Match columns" description="We matched what we could. Adjust anything that's off.">
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ...fields.map((f) => ({ key: f.name, label: f.label, optional: f.optional })),
                  { key: FILENAME_FIELD, label: "File name / label", optional: true },
                ].map((f) => (
                  <div key={f.key} className="grid gap-1.5">
                    <Label htmlFor={`map-${f.key}`}>
                      {f.label}
                      {f.optional && <span className="font-normal text-subtle-foreground">Optional</span>}
                    </Label>
                    <Select
                      value={mapping[f.key] ?? NONE}
                      onValueChange={(v) =>
                        setMapping((m) => {
                          const next = { ...m };
                          if (v === NONE) delete next[f.key];
                          else next[f.key] = v;
                          return next;
                        })
                      }
                    >
                      <SelectTrigger id={`map-${f.key}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>Not used</SelectItem>
                        {parsed.headers.map((h) => (
                          <SelectItem key={h} value={h}>
                            {h}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
              </div>
            </Step>
          )}

          {parsed && (
            <Step n={4} title="Review">
              <div className="mb-3 flex flex-wrap gap-2 text-[13px]">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-1 font-medium text-success">
                  <CircleCheck className="size-3.5" /> {valid.length} ready
                </span>
                {invalid > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-danger-soft px-2.5 py-1 font-medium text-danger">
                    <CircleAlert className="size-3.5" /> {invalid} with problems (skipped)
                  </span>
                )}
              </div>
              <div className="max-h-96 overflow-auto rounded-xl border border-border">
                <table className="w-full text-left text-[13px]">
                  <thead className="sticky top-0 bg-surface-muted text-[12px] text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">Row</th>
                      <th className="px-3 py-2 font-medium">File</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {rows.slice(0, 200).map((r) => (
                      <tr key={r.index} className={cn(!r.ok && "bg-danger-soft/40")}>
                        <td className="px-3 py-2 text-muted-foreground tabular-nums">{r.index + 2}</td>
                        <td className="max-w-48 truncate px-3 py-2 font-mono text-[12px]">{r.filename}</td>
                        <td className="px-3 py-2">
                          {r.ok ? (
                            <span className="block max-w-72 truncate text-muted-foreground" title={r.payload}>
                              {r.payload}
                            </span>
                          ) : (
                            <span className="text-danger">
                              {Object.entries(r.errors)
                                .map(([k, v]) => `${fields.find((f) => f.name === k)?.label ?? k}: ${v}`)
                                .join(" · ")}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {rows.length > 200 && (
                  <p className="px-3 py-2 text-[12px] text-muted-foreground">
                    Showing the first 200 of {rows.length} rows.
                  </p>
                )}
              </div>
            </Step>
          )}
        </div>

        <aside className="grid gap-4 rounded-2xl border border-border bg-surface p-4 shadow-card sm:p-5 lg:[@media(min-height:46rem)]:sticky lg:[@media(min-height:46rem)]:top-20">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Design & output</h2>
          <div
            className={cn(
              "flex aspect-square items-center justify-center rounded-xl p-4",
              design.transparent ? "checkerboard" : "bg-surface-muted/60",
            )}
          >
            {sample ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={sample} alt="Sample of the first code" className="max-h-full max-w-full object-contain" />
            ) : (
              <p className="px-6 text-center text-[12.5px] text-muted-foreground">
                A sample of your first code appears here.
              </p>
            )}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="bulk-design">Design</Label>
            <Select value={designSource} onValueChange={setDesignSource}>
              <SelectTrigger id="bulk-design">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="studio">Current studio design</SelectItem>
                {presets.map((p) => (
                  <SelectItem key={p.id} value={`preset:${p.id}`}>
                    Preset · {p.name}
                  </SelectItem>
                ))}
                {TEMPLATES.map((t) => (
                  <SelectItem key={t.id} value={`template:${t.id}`}>
                    Template · {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Segmented
            aria-label="Output"
            value={output}
            onValueChange={setOutput}
            options={[
              { value: "zip", label: "ZIP of images" },
              { value: "pdf", label: "PDF sheet" },
            ]}
          />

          {output === "zip" ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="zip-format">Format</Label>
                <Select value={zipFormat} onValueChange={(v) => setZipFormat(v as "png" | "svg")}>
                  <SelectTrigger id="zip-format">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="png">PNG</SelectItem>
                    <SelectItem value="svg">SVG</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {zipFormat === "png" && (
                <div className="grid gap-1.5">
                  <Label htmlFor="zip-size">Size</Label>
                  <Select value={pngSize} onValueChange={setPngSize}>
                    <SelectTrigger id="zip-size">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["512", "1024", "2048"].map((s) => (
                        <SelectItem key={s} value={s}>
                          {s} px
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          ) : (
            <div className="grid gap-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="sheet-page">Paper</Label>
                  <Select value={page} onValueChange={(v) => setPage(v as PageSize)}>
                    <SelectTrigger id="sheet-page">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(PAGE_SIZES).map(([k, v]) => (
                        <SelectItem key={k} value={k}>
                          {v.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="sheet-cols">Per row</Label>
                  <Select value={columns} onValueChange={setColumns}>
                    <SelectTrigger id="sheet-cols">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["2", "3", "4", "5", "6"].map((s) => (
                        <SelectItem key={s} value={s}>
                          {s} codes
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <label className="flex items-center justify-between text-[13px] font-medium">
                Labels under codes <Switch checked={labels} onCheckedChange={setLabels} />
              </label>
              <label className="flex items-center justify-between text-[13px] font-medium">
                Cut guides <Switch checked={guides} onCheckedChange={setGuides} />
              </label>
            </div>
          )}

          {progress ? (
            <div className="grid gap-2">
              <div className="h-1.5 overflow-hidden rounded-full bg-surface-muted">
                <div
                  className="h-full rounded-full bg-foreground transition-[width]"
                  style={{ width: `${(progress.done / progress.total) * 100}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[12.5px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <LoaderCircle className="size-3.5 animate-spin" /> Generating {progress.done} / {progress.total}
                </span>
                <button
                  type="button"
                  className="font-medium text-foreground hover:underline"
                  onClick={() => (cancelRef.current = true)}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <Button size="lg" disabled={valid.length === 0} onClick={generate}>
              <Package />{" "}
              {valid.length > 0
                ? `Generate ${valid.length} code${valid.length === 1 ? "" : "s"}`
                : "Add data to generate"}
            </Button>
          )}
        </aside>
      </div>
    </div>
  );
}
