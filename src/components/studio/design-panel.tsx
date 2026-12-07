"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ImagePlus, RotateCcw, Save, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Segmented, Slider, Switch, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/controls";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  CORNER_DOT_STYLES,
  CORNER_SQUARE_STYLES,
  DEFAULT_DESIGN,
  DOT_STYLES,
  FRAME_STYLES,
  TEMPLATES,
  applyTemplate,
  contrastReport,
  type Design,
  type DesignTemplate,
} from "@/lib/qr/design";
import { renderArtwork, svgToDataUrl } from "@/lib/qr/render";
import { UploadError, prepareLogo } from "@/lib/security/upload";
import { listPresets, removePreset, savePreset, type Preset } from "@/lib/storage/local";
import { cn } from "@/lib/utils";
import { ColorField, CornerGlyph, OptionGrid, SettingRow, ShapeGlyph } from "./design-controls";

type Update = (patch: Partial<Design>) => void;

const thumbCache = new Map<string, string>();

function DesignThumb({ design, label }: { design: Design; label: string }) {
  const key = JSON.stringify({ ...design, logo: design.logo ? design.logo.dataUrl.length : null });
  const [rendered, setRendered] = useState<{ key: string; url: string } | null>(null);
  const src = thumbCache.get(key) ?? (rendered?.key === key ? rendered.url : null);
  useEffect(() => {
    if (thumbCache.has(key)) return;
    let alive = true;
    renderArtwork("QR Studio", { ...design, quietZone: 1 })
      .then((art) => {
        const url = svgToDataUrl(art.svg);
        thumbCache.set(key, url);
        if (alive) setRendered({ key, url });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [key, design]);
  return (
    <span
      className={cn(
        "flex size-14 items-center justify-center overflow-hidden rounded-lg",
        design.transparent ? "checkerboard" : "bg-white",
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="max-h-full max-w-full object-contain" />
      ) : (
        <span className="size-10 animate-pulse rounded bg-surface-muted" aria-hidden />
      )}
      <span className="sr-only">{label}</span>
    </span>
  );
}

function Templates({ design, onDesign }: { design: Design; onDesign: (d: Design) => void }) {
  const [presets, setPresets] = useState<Preset[]>([]);
  const [saveOpen, setSaveOpen] = useState(false);
  const [name, setName] = useState("");

  const refresh = useCallback(() => {
    void listPresets().then(setPresets);
  }, []);
  useEffect(() => {
    refresh();
    const onStorage = (e: Event) => (e as CustomEvent).detail === "presets" && refresh();
    window.addEventListener("qr-studio:storage", onStorage);
    return () => window.removeEventListener("qr-studio:storage", onStorage);
  }, [refresh]);

  const apply = (t: DesignTemplate) => {
    onDesign(applyTemplate(design, t));
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <div className="flex items-center justify-between">
        <h3 className="text-[13px] font-medium">Templates</h3>
        <Button variant="ghost" size="sm" onClick={() => setSaveOpen(true)}>
          <Save /> Save preset
        </Button>
      </div>
      <div className="scrollbar-none relative -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {TEMPLATES.map((t) => {
          const d = applyTemplate({ ...DEFAULT_DESIGN, logo: null }, t);
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => apply(t)}
              className="group grid shrink-0 justify-items-center gap-1 rounded-xl border border-border bg-surface p-1.5 pb-1 transition-[border-color,box-shadow] outline-none hover:border-border-strong hover:shadow-card focus-visible:ring-2 focus-visible:ring-accent/30"
              aria-label={`Apply ${t.name} template`}
            >
              <DesignThumb design={d} label={t.name} />
              <span className="text-[11px] font-medium text-muted-foreground group-hover:text-foreground">
                {t.name}
              </span>
            </button>
          );
        })}
      </div>
      {presets.length > 0 && (
        <div className="grid gap-2">
          <h3 className="text-[12px] font-medium tracking-wide text-muted-foreground uppercase">My presets</h3>
          <div className="scrollbar-none relative -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {presets.map((p) => (
              <div key={p.id} className="group relative shrink-0">
                <button
                  type="button"
                  onClick={() => onDesign({ ...p.design })}
                  className="grid justify-items-center gap-1 rounded-xl border border-border bg-surface p-1.5 pb-1 outline-none hover:border-border-strong focus-visible:ring-2 focus-visible:ring-accent/30"
                  aria-label={`Apply preset ${p.name}`}
                >
                  <DesignThumb design={p.design} label={p.name} />
                  <span className="max-w-14 truncate text-[11px] font-medium text-muted-foreground">{p.name}</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await removePreset(p.id);
                    toast(`Deleted “${p.name}”`);
                  }}
                  className="absolute -top-1.5 -right-1.5 hidden rounded-full border border-border bg-surface p-1 text-muted-foreground shadow-soft group-focus-within:flex group-hover:flex hover:text-danger"
                  aria-label={`Delete preset ${p.name}`}
                >
                  <Trash2 className="size-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <Dialog open={saveOpen} onOpenChange={setSaveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save design preset</DialogTitle>
            <DialogDescription>
              Presets are stored in this browser so you can reuse a look for any QR code.
            </DialogDescription>
          </DialogHeader>
          <form
            className="grid gap-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const preset = await savePreset(name || "My preset", design);
              setSaveOpen(false);
              setName("");
              toast.success(`Saved “${preset.name}”`);
            }}
          >
            <Input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Brand colours"
              maxLength={40}
              aria-label="Preset name"
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSaveOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save preset</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StyleTab({ design, update }: { design: Design; update: Update }) {
  return (
    <div className="grid gap-5">
      <OptionGrid
        label="Pattern"
        value={design.dotsType}
        options={DOT_STYLES}
        onChange={(v) => update({ dotsType: v })}
        render={(v) => <ShapeGlyph kind={v} />}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <OptionGrid
          label="Corner frame"
          value={design.cornerSquareType}
          options={CORNER_SQUARE_STYLES}
          onChange={(v) => update({ cornerSquareType: v })}
          render={(v) => <CornerGlyph square={v} dot={design.cornerDotType} />}
        />
        <OptionGrid
          label="Corner dot"
          value={design.cornerDotType}
          options={CORNER_DOT_STYLES}
          columns={2}
          onChange={(v) => update({ cornerDotType: v })}
          render={(v) => <CornerGlyph square={design.cornerSquareType} dot={v} />}
        />
      </div>
    </div>
  );
}

function ContrastNote({ design }: { design: Design }) {
  const report = contrastReport(design);
  if (report.level === "good") {
    return (
      <p className="rounded-lg bg-success-soft px-3 py-2 text-[12.5px] text-success">
        Contrast {report.ratio.toFixed(1)}:1 — easy for cameras to read.
      </p>
    );
  }
  return (
    <p
      className={cn(
        "rounded-lg px-3 py-2 text-[12.5px] leading-snug",
        report.level === "poor" ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning",
      )}
    >
      {report.inverted
        ? "Light code on a dark background — many scanners can't read inverted codes. Use a darker foreground than background."
        : `Contrast is ${report.ratio.toFixed(1)}:1. Aim for at least 4:1 so the code scans reliably.`}
    </p>
  );
}

function ColorsTab({ design, update }: { design: Design; update: Update }) {
  const g = design.gradient;
  return (
    <div className="grid gap-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <ColorField
          label="Foreground"
          value={g.enabled ? g.from : design.foreground}
          onChange={(v) => (g.enabled ? update({ gradient: { ...g, from: v } }) : update({ foreground: v }))}
        />
        <ColorField
          label="Background"
          value={design.background}
          onChange={(v) => update({ background: v })}
          disabled={design.transparent}
        />
      </div>
      <SettingRow
        label="Transparent background"
        description="For placing the code on your own artwork."
        htmlFor="transparent"
      >
        <Switch id="transparent" checked={design.transparent} onCheckedChange={(v) => update({ transparent: v })} />
      </SettingRow>
      <div className="grid gap-3 rounded-xl border border-border p-3.5">
        <SettingRow label="Gradient" htmlFor="gradient">
          <Switch
            id="gradient"
            checked={g.enabled}
            onCheckedChange={(v) => update({ gradient: { ...g, enabled: v, from: v ? design.foreground : g.from } })}
          />
        </SettingRow>
        {g.enabled && (
          <div className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <ColorField label="Start" value={g.from} onChange={(v) => update({ gradient: { ...g, from: v } })} />
              <ColorField label="End" value={g.to} onChange={(v) => update({ gradient: { ...g, to: v } })} />
            </div>
            <Segmented
              aria-label="Gradient type"
              value={g.type}
              onValueChange={(v) => update({ gradient: { ...g, type: v } })}
              options={[
                { value: "linear", label: "Linear" },
                { value: "radial", label: "Radial" },
              ]}
            />
            {g.type === "linear" && (
              <div className="grid gap-2">
                <div className="flex justify-between text-[13px]">
                  <span className="font-medium">Angle</span>
                  <span className="text-muted-foreground tabular-nums">{g.rotation}°</span>
                </div>
                <Slider
                  aria-label="Gradient angle"
                  min={0}
                  max={360}
                  step={15}
                  value={[g.rotation]}
                  onValueChange={([v]) => update({ gradient: { ...g, rotation: v } })}
                />
              </div>
            )}
          </div>
        )}
      </div>
      <div className="grid gap-3 rounded-xl border border-border p-3.5">
        <SettingRow label="Custom corner colours" htmlFor="corners">
          <Switch id="corners" checked={design.customCorners} onCheckedChange={(v) => update({ customCorners: v })} />
        </SettingRow>
        {design.customCorners && (
          <div className="grid gap-3 sm:grid-cols-2">
            <ColorField
              label="Corner frame"
              value={design.cornerSquareColor}
              onChange={(v) => update({ cornerSquareColor: v })}
            />
            <ColorField
              label="Corner dot"
              value={design.cornerDotColor}
              onChange={(v) => update({ cornerDotColor: v })}
            />
          </div>
        )}
      </div>
      <ContrastNote design={design} />
    </div>
  );
}

function LogoTab({ design, update }: { design: Design; update: Update }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const logo = design.logo;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const dataUrl = await prepareLogo(file);
      update({
        logo: {
          dataUrl,
          name: file.name.slice(0, 200),
          size: 0.22,
          padding: 6,
          clearBackground: true,
          position: "center",
        },
        errorCorrection: "H",
      });
      toast.success("Logo added. Error correction set to High so the code stays scannable.");
    } catch (err) {
      toast.error(err instanceof UploadError ? err.message : "That image couldn't be used.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="grid gap-5">
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      {!logo ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void handleFile(e.dataTransfer.files?.[0]);
          }}
          className={cn(
            "flex flex-col items-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent/30",
            dragging
              ? "border-accent bg-accent-soft"
              : "border-border-strong bg-surface-muted/40 hover:bg-surface-muted",
          )}
        >
          <span className="flex size-10 items-center justify-center rounded-full bg-surface shadow-soft">
            {busy ? <Upload className="size-4 animate-pulse" /> : <ImagePlus className="size-4" />}
          </span>
          <span className="text-[13.5px] font-medium">{busy ? "Processing…" : "Upload a logo"}</span>
          <span className="text-[12px] text-muted-foreground">
            PNG, JPG, WebP or SVG · up to 1 MB · SVGs are sanitised
          </span>
        </button>
      ) : (
        <>
          <div className="flex items-center gap-3 rounded-xl border border-border bg-surface p-2.5">
            <span className="checkerboard flex size-12 items-center justify-center overflow-hidden rounded-lg">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logo.dataUrl} alt="" className="max-h-10 max-w-10 object-contain" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13.5px] font-medium">{logo.name}</span>
              <button
                type="button"
                className="text-[12.5px] text-accent hover:underline"
                onClick={() => inputRef.current?.click()}
              >
                Replace
              </button>
            </span>
            <Button variant="ghost" size="icon-sm" aria-label="Remove logo" onClick={() => update({ logo: null })}>
              <Trash2 />
            </Button>
          </div>
          <Segmented
            aria-label="Logo position"
            value={logo.position}
            onValueChange={(v) => update({ logo: { ...logo, position: v } })}
            options={[
              { value: "center", label: "Centre" },
              { value: "bottom-right", label: "Corner badge" },
            ]}
          />
          <div className="grid gap-2">
            <div className="flex justify-between text-[13px]">
              <span className="font-medium">Size</span>
              <span className="text-muted-foreground tabular-nums">{Math.round(logo.size * 100)}%</span>
            </div>
            <Slider
              aria-label="Logo size"
              min={0.1}
              max={0.35}
              step={0.01}
              value={[logo.size]}
              onValueChange={([v]) => update({ logo: { ...logo, size: v } })}
            />
          </div>
          <div className="grid gap-2">
            <div className="flex justify-between text-[13px]">
              <span className="font-medium">Padding</span>
              <span className="text-muted-foreground tabular-nums">{logo.padding}</span>
            </div>
            <Slider
              aria-label="Logo padding"
              min={0}
              max={20}
              step={1}
              value={[logo.padding]}
              onValueChange={([v]) => update({ logo: { ...logo, padding: v } })}
            />
          </div>
          {logo.position === "center" && (
            <SettingRow
              label="Clear modules behind logo"
              description="Keeps the logo crisp. Turn off for transparent logos."
              htmlFor="clear-bg"
            >
              <Switch
                id="clear-bg"
                checked={logo.clearBackground}
                onCheckedChange={(v) => update({ logo: { ...logo, clearBackground: v } })}
              />
            </SettingRow>
          )}
          {design.errorCorrection !== "H" && (
            <p className="rounded-lg bg-warning-soft px-3 py-2 text-[12.5px] text-warning">
              Logos hide part of the code. High error correction is recommended.{" "}
              <button
                type="button"
                className="font-medium underline underline-offset-2"
                onClick={() => update({ errorCorrection: "H" })}
              >
                Switch to High
              </button>
            </p>
          )}
        </>
      )}
    </div>
  );
}

function FrameTab({ design, update }: { design: Design; update: Update }) {
  const f = design.frame;
  const hasLabel = f.style === "label-bottom" || f.style === "label-top" || f.style === "caption";
  return (
    <div className="grid gap-5">
      <OptionGrid
        label="Frame"
        value={f.style}
        options={FRAME_STYLES}
        columns={5}
        onChange={(v) => update({ frame: { ...f, style: v } })}
        render={(v) => <FrameGlyph style={v} />}
      />
      {f.style !== "none" && (
        <>
          {hasLabel && (
            <div className="grid gap-1.5">
              <label htmlFor="frame-text" className="text-[13px] font-medium">
                Scan label
              </label>
              <Input
                id="frame-text"
                value={f.text}
                maxLength={40}
                placeholder="SCAN ME"
                onChange={(e) => update({ frame: { ...f, text: e.target.value } })}
              />
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <ColorField
              label={f.style === "caption" ? "Label colour" : "Frame colour"}
              value={f.color}
              onChange={(v) => update({ frame: { ...f, color: v } })}
            />
            {(f.style === "label-bottom" || f.style === "label-top") && (
              <ColorField
                label="Label text"
                value={f.textColor}
                onChange={(v) => update({ frame: { ...f, textColor: v } })}
              />
            )}
          </div>
          {f.style !== "caption" && (
            <SettingRow label="Rounded corners" htmlFor="frame-rounded">
              <Switch
                id="frame-rounded"
                checked={f.rounded}
                onCheckedChange={(v) => update({ frame: { ...f, rounded: v } })}
              />
            </SettingRow>
          )}
        </>
      )}
    </div>
  );
}

function FrameGlyph({ style }: { style: string }) {
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.6">
      {style === "none" && <rect x="5" y="5" width="14" height="14" rx="1" strokeDasharray="2 2" />}
      {style === "border" && (
        <>
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <rect x="7" y="7" width="10" height="10" fill="currentColor" stroke="none" opacity=".35" />
        </>
      )}
      {style === "label-bottom" && (
        <>
          <rect x="4" y="2" width="16" height="20" rx="3" />
          <rect x="7" y="5" width="10" height="10" fill="currentColor" stroke="none" opacity=".35" />
          <path d="M8 18.5h8" />
        </>
      )}
      {style === "label-top" && (
        <>
          <rect x="4" y="2" width="16" height="20" rx="3" />
          <rect x="7" y="9" width="10" height="10" fill="currentColor" stroke="none" opacity=".35" />
          <path d="M8 5.5h8" />
        </>
      )}
      {style === "caption" && (
        <>
          <rect x="6" y="3" width="12" height="12" fill="currentColor" stroke="none" opacity=".35" />
          <path d="M8 19.5h8" />
        </>
      )}
    </svg>
  );
}

const EC_INFO = {
  L: "Low · 7% recovery. Most compact.",
  M: "Medium · 15% recovery. A good default.",
  Q: "Quartile · 25% recovery.",
  H: "High · 30% recovery. Best with logos or for print that may get scuffed.",
} as const;

function AdvancedTab({ design, update, onReset }: { design: Design; update: Update; onReset: () => void }) {
  return (
    <div className="grid gap-5">
      <div className="grid gap-2">
        <span className="text-[13px] font-medium">Error correction</span>
        <Segmented
          aria-label="Error correction level"
          value={design.errorCorrection}
          onValueChange={(v) => update({ errorCorrection: v })}
          options={(["L", "M", "Q", "H"] as const).map((v) => ({ value: v, label: v, title: EC_INFO[v] }))}
        />
        <p className="text-[12.5px] text-muted-foreground">{EC_INFO[design.errorCorrection]}</p>
      </div>
      <div className="grid gap-2">
        <div className="flex justify-between text-[13px]">
          <span className="font-medium">Margin (quiet zone)</span>
          <span className="text-muted-foreground tabular-nums">{design.quietZone} modules</span>
        </div>
        <Slider
          aria-label="Margin"
          min={0}
          max={10}
          step={1}
          value={[design.quietZone]}
          onValueChange={([v]) => update({ quietZone: v })}
        />
        <p className="text-[12.5px] text-muted-foreground">
          {design.quietZone < 2 && design.frame.style === "none"
            ? "Very small margins can stop codes scanning when placed next to other graphics."
            : "4 modules is the standard. Frames add their own breathing room."}
        </p>
      </div>
      <Button variant="outline" onClick={onReset} className="justify-self-start">
        <RotateCcw /> Reset design
      </Button>
    </div>
  );
}

export function DesignPanel({ design, onDesign }: { design: Design; onDesign: (d: Design) => void }) {
  const update: Update = (patch) => onDesign({ ...design, ...patch });
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <Templates design={design} onDesign={onDesign} />
      <Tabs defaultValue="style" className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <TabsList className="scrollbar-none relative w-full overflow-x-auto">
          <TabsTrigger value="style">Style</TabsTrigger>
          <TabsTrigger value="colors">Colours</TabsTrigger>
          <TabsTrigger value="logo">Logo</TabsTrigger>
          <TabsTrigger value="frame">Frame</TabsTrigger>
          <TabsTrigger value="advanced">Advanced</TabsTrigger>
        </TabsList>
        <TabsContent value="style">
          <StyleTab design={design} update={update} />
        </TabsContent>
        <TabsContent value="colors">
          <ColorsTab design={design} update={update} />
        </TabsContent>
        <TabsContent value="logo">
          <LogoTab design={design} update={update} />
        </TabsContent>
        <TabsContent value="frame">
          <FrameTab design={design} update={update} />
        </TabsContent>
        <TabsContent value="advanced">
          <AdvancedTab
            design={design}
            update={update}
            onReset={() => {
              onDesign({ ...DEFAULT_DESIGN });
              toast("Design reset to defaults");
            }}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
