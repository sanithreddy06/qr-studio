"use client";

import { useState } from "react";
import { Copy, Download, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { trackGeneration } from "@/lib/analytics/track";
import {
  PAGE_SIZES,
  buildFilename,
  downloadBlob,
  pngBlob,
  sheetPdf,
  singlePdf,
  svgBlob,
  type ExportFormat,
  type PageSize,
} from "@/lib/export/files";
import type { Design } from "@/lib/qr/design";
import type { RenderResult } from "@/lib/qr/render";
import type { Verdict } from "./scan-status";

const PNG_SIZES = [512, 1024, 2048, 4096];

export interface ExportRequest {
  art: RenderResult;
  design: Design;
  baseName: string;
  /** QR type id, for the site's anonymous generation counter. */
  typeId: string;
  caption: string;
  verdict: Verdict;
}

export function ExportPanel({
  request,
  onDesign,
  onExported,
}: {
  request: ExportRequest | null;
  onDesign: (d: Design) => void;
  onExported: () => void;
}) {
  const [format, setFormat] = useState<ExportFormat>("png");
  const [pngSize, setPngSize] = useState("2048");
  const [customSize, setCustomSize] = useState("1500");
  const [page, setPage] = useState<PageSize>("a4");
  const [printSize, setPrintSize] = useState("60");
  const [copies, setCopies] = useState("1");
  const [caption, setCaption] = useState(true);
  const [customFilename, setCustomFilename] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const baseName = request?.baseName ?? "qr-code";
  // Follows the content until the user types their own name.
  const filename = customFilename ?? buildFilename(baseName, "x").replace(/\.x$/, "");

  const pixelWidth = pngSize === "custom" ? Math.min(8192, Math.max(64, Number(customSize) || 0)) : Number(pngSize);
  const customInvalid =
    pngSize === "custom" && (!/^\d+$/.test(customSize) || Number(customSize) < 64 || Number(customSize) > 8192);

  const run = async () => {
    if (!request) return;
    setConfirmOpen(false);
    setBusy(true);
    const name = (filename.trim() || "qr-code").replace(/[^\w.-]+/g, "-");
    try {
      const { art, design } = request;
      if (format === "svg") {
        downloadBlob(svgBlob(art), `${name}.svg`);
      } else if (format === "png") {
        downloadBlob(await pngBlob(art, pixelWidth, design.transparent), `${name}.png`);
      } else {
        const sizeMm = Number(printSize);
        const n = Math.max(1, Math.min(200, Number(copies) || 1));
        const blob =
          n === 1
            ? await singlePdf(art, { page, sizeMm, title: name, caption: caption ? request.caption : undefined })
            : await sheetPdf(
                Array.from({ length: n }, () => ({ art, label: caption ? request.caption : undefined })),
                {
                  page,
                  columns: Math.max(1, Math.floor((PAGE_SIZES[page].width / 2.835 - 24) / (sizeMm + 10))),
                  showLabels: caption,
                  cutGuides: true,
                  title: name,
                },
              );
        downloadBlob(blob, `${name}.pdf`);
      }
      trackGeneration("download", request.typeId);
      onExported();
      toast.success("Downloaded", { description: "Saved to your history in this browser." });
    } catch (err) {
      console.error(err);
      toast.error("Export failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const copyImage = async () => {
    if (!request) return;
    try {
      const blob = await pngBlob(request.art, 1024, request.design.transparent);
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      trackGeneration("copy", request.typeId);
      toast.success("Image copied to clipboard");
    } catch {
      toast.error("Your browser doesn't allow copying images. Download it instead.");
    }
  };

  const disabled = !request || busy || customInvalid;
  const unsafe = request?.verdict === "bad";

  return (
    <div className="@container grid grid-cols-[minmax(0,1fr)] gap-4">
      <Segmented
        aria-label="Export format"
        value={format}
        onValueChange={setFormat}
        options={[
          { value: "png", label: "PNG" },
          { value: "svg", label: "SVG" },
          { value: "pdf", label: "PDF" },
        ]}
      />

      {format === "png" && (
        <div className="grid gap-3">
          <div className="grid grid-cols-1 gap-3 @[19rem]:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="png-size">Size</Label>
              <Select value={pngSize} onValueChange={setPngSize}>
                <SelectTrigger id="png-size">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PNG_SIZES.map((s) => (
                    <SelectItem key={s} value={String(s)}>
                      {s} px{s === 2048 ? " · print" : s === 4096 ? " · poster" : ""}
                    </SelectItem>
                  ))}
                  <SelectItem value="custom">Custom…</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {pngSize === "custom" ? (
              <div className="grid gap-1.5">
                <Label htmlFor="png-custom">Width (px)</Label>
                <Input
                  id="png-custom"
                  inputMode="numeric"
                  value={customSize}
                  aria-invalid={customInvalid || undefined}
                  onChange={(e) => setCustomSize(e.target.value)}
                />
              </div>
            ) : (
              <div className="grid content-end gap-1.5 pb-2.5">
                <label
                  htmlFor="png-transparent"
                  className="flex items-center justify-between gap-2 text-[13px] font-medium"
                >
                  Transparent
                  <Switch
                    id="png-transparent"
                    checked={request?.design.transparent ?? false}
                    disabled={!request}
                    onCheckedChange={(v) => request && onDesign({ ...request.design, transparent: v })}
                  />
                </label>
              </div>
            )}
          </div>
          {customInvalid && <p className="text-[12.5px] text-danger">Enter a width between 64 and 8192 pixels.</p>}
        </div>
      )}

      {format === "svg" && (
        <p className="text-[12.5px] leading-snug text-muted-foreground">
          Vector file that stays sharp at any size — ideal for print shops, Figma and Illustrator.
        </p>
      )}

      {format === "pdf" && (
        <div className="grid grid-cols-1 gap-3 @[19rem]:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="pdf-page">Paper</Label>
            <Select value={page} onValueChange={(v) => setPage(v as PageSize)}>
              <SelectTrigger id="pdf-page">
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
            <Label htmlFor="pdf-size">Printed width</Label>
            <Select value={printSize} onValueChange={setPrintSize}>
              <SelectTrigger id="pdf-size">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["25", "40", "60", "80", "100", "150"].map((s) => (
                  <SelectItem key={s} value={s}>
                    {Number(s) / 10} cm
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pdf-copies">Copies</Label>
            <Select value={copies} onValueChange={setCopies}>
              <SelectTrigger id="pdf-copies">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["1", "4", "6", "12", "24", "48"].map((s) => (
                  <SelectItem key={s} value={s}>
                    {s === "1" ? "1 (centred)" : `${s} · sheet`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid content-end gap-1.5 pb-2.5">
            <label htmlFor="pdf-caption" className="flex items-center justify-between gap-2 text-[13px] font-medium">
              Caption
              <Switch id="pdf-caption" checked={caption} onCheckedChange={setCaption} />
            </label>
          </div>
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-1.5">
        <Label htmlFor="filename">File name</Label>
        <div className="flex items-center rounded-[10px] border border-border bg-surface shadow-soft focus-within:border-accent/60 focus-within:ring-[3px] focus-within:ring-accent/12">
          <input
            id="filename"
            value={filename}
            onChange={(e) => setCustomFilename(e.target.value)}
            spellCheck={false}
            className="h-10 w-0 min-w-0 flex-1 bg-transparent pl-3 text-[13.5px] outline-none"
          />
          <span className="pr-3 font-mono text-[12.5px] text-subtle-foreground">.{format}</span>
        </div>
      </div>

      <div className="flex gap-2">
        <Button
          size="lg"
          className="min-w-0 flex-1 shrink max-[359px]:px-3"
          disabled={disabled}
          onClick={() => (unsafe ? setConfirmOpen(true) : run())}
        >
          {busy ? <LoaderCircle className="animate-spin" /> : <Download />}
          {busy ? "Preparing…" : `Download ${format.toUpperCase()}`}
        </Button>
        <Button
          size="lg"
          variant="outline"
          className="px-3.5"
          disabled={!request || busy}
          onClick={copyImage}
          aria-label="Copy image to clipboard"
        >
          <Copy />
        </Button>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>This code may not scan</DialogTitle>
            <DialogDescription>
              Our decoder couldn&apos;t read this design. Phones may fail too. We recommend adjusting contrast, logo
              size or error correction before printing.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={run}>
              Download anyway
            </Button>
            <Button onClick={() => setConfirmOpen(false)}>Keep editing</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
