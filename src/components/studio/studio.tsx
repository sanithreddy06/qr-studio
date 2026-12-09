"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Copy, ExternalLink, Globe2, LoaderCircle } from "lucide-react";
import { TypeIcon } from "@/components/brand/type-icon";
import { Tooltip } from "@/components/ui/controls";
import { DEFAULT_DESIGN, type Design } from "@/lib/qr/design";
import { BYTE_CAPACITY, utf8ByteLength } from "@/lib/qr/encoders";
import { encodeValues, fileLabel, getType, type QRTypeDef, type Values } from "@/lib/qr/registry";
import { rasterize } from "@/lib/qr/render";
import { addHistory, loadDraft, saveDraft, takeHandoff } from "@/lib/storage/local";
import { SITE_URL, cn } from "@/lib/utils";
import { DesignPanel } from "./design-panel";
import { ExportPanel, type ExportRequest } from "./export-panel";
import { ScanStatus, scanVerdict } from "./scan-status";
import { TypeForm } from "./type-form";
import { TypePicker } from "./type-picker";
import { useArtwork } from "./use-artwork";

function Section({
  step,
  title,
  description,
  children,
  className,
}: {
  step: number;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={`step-${step}`}
      className={cn("rounded-2xl border border-border bg-surface p-4 shadow-card sm:p-5", className)}
    >
      <header className="mb-4 flex items-baseline gap-2.5">
        <span className="flex size-5 shrink-0 translate-y-[-1px] items-center justify-center rounded-full bg-foreground text-[11px] font-semibold text-white tabular-nums">
          {step}
        </span>
        <div>
          <h2 id={`step-${step}`} className="text-[15px] font-semibold tracking-[-0.01em]">
            {title}
          </h2>
          {description && <p className="mt-0.5 text-[13px] text-muted-foreground">{description}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

function Payload({ payload, type }: { payload: string; type: QRTypeDef }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const bytes = utf8ByteLength(payload);
  const previewHref =
    type.output === "hosted"
      ? payload.replace(SITE_URL, typeof window !== "undefined" ? window.location.origin : SITE_URL)
      : null;
  return (
    <div className="grid gap-2">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex items-center justify-between rounded-lg text-[12.5px] font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent/30"
      >
        <span>Encoded content · {bytes} bytes</span>
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="relative rounded-xl bg-surface-muted p-3 pr-10">
          <pre className="max-h-40 overflow-auto font-mono text-[11.5px] leading-relaxed break-all whitespace-pre-wrap text-foreground/85">
            {payload}
          </pre>
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(payload);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="absolute top-2 right-2 rounded-md p-1.5 text-muted-foreground hover:bg-surface hover:text-foreground"
            aria-label="Copy encoded content"
          >
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          </button>
        </div>
      )}
      {previewHref && (
        <a
          href={previewHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 justify-self-start text-[12.5px] font-medium text-accent hover:underline"
        >
          Preview the hosted page <ExternalLink className="size-3" />
        </a>
      )}
    </div>
  );
}

function EmptyPreview({ type }: { type: QRTypeDef }) {
  return (
    <div className="dot-grid flex aspect-square w-full flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border-strong/70 p-6 text-center">
      <span className="flex size-11 items-center justify-center rounded-xl bg-surface shadow-card">
        <TypeIcon name={type.icon} className="size-5" />
      </span>
      <div>
        <p className="text-[14px] font-medium">Your QR code appears here</p>
        <p className="mt-1 text-[12.5px] text-muted-foreground">
          Fill in the {type.name.toLowerCase()} details to generate it instantly.
        </p>
      </div>
    </div>
  );
}

export function Studio({
  initialTypeId = "url",
  heading,
  intro,
  eyebrow,
}: {
  /** The type selected on first load (landing pages pick their own). */
  initialTypeId?: string;
  heading?: React.ReactNode;
  intro?: React.ReactNode;
  /** Rendered above the heading, e.g. breadcrumbs. */
  eyebrow?: React.ReactNode;
}) {
  const pinnedType = initialTypeId !== "url";
  const [type, setType] = useState<QRTypeDef>(() => getType(initialTypeId));
  const [initialValues, setInitialValues] = useState<Values>(() => getType(initialTypeId).defaults);
  const [formKey, setFormKey] = useState(0);
  const [values, setValues] = useState<Values>(initialValues);
  const [design, setDesign] = useState<Design>(DEFAULT_DESIGN);
  const [hydrated, setHydrated] = useState(false);
  const valuesRef = useRef<string>("");

  // Restore: a handoff from History/Dynamic/Bulk wins over the saved draft.
  // On a type-specific landing page, a draft of another type keeps only its design.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const handoff = takeHandoff();
      const draft = handoff ? null : await loadDraft();
      if (cancelled) return;
      if (!handoff && draft && pinnedType && draft.typeId !== initialTypeId) {
        if (draft.design) setDesign(draft.design);
        setHydrated(true);
        return;
      }
      const source = handoff ?? draft;
      if (source) {
        const t = getType(source.typeId ?? "url");
        const v = { ...t.defaults, ...(source.values ?? {}) };
        setType(t);
        setInitialValues(v);
        setValues(v);
        valuesRef.current = JSON.stringify(v);
        if (source.design) setDesign(source.design);
        setFormKey((k) => k + 1);
      }
      setHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [pinnedType, initialTypeId]);

  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => void saveDraft({ typeId: type.id, values, design }), 400);
    return () => clearTimeout(t);
  }, [hydrated, type.id, values, design]);

  const onValuesChange = useCallback((v: Values) => {
    const json = JSON.stringify(v);
    if (json === valuesRef.current) return;
    valuesRef.current = json;
    setValues(JSON.parse(json));
  }, []);

  const selectType = (t: QRTypeDef) => {
    if (t.id === type.id) return;
    setType(t);
    setInitialValues(t.defaults);
    setValues(t.defaults);
    valuesRef.current = JSON.stringify(t.defaults);
    setFormKey((k) => k + 1);
  };

  const encoded = useMemo(() => encodeValues(type, values), [type, values]);
  const payload = encoded.ok ? encoded.payload : null;
  const { art, previewUrl, error, rendering, scan } = useArtwork(payload, design);
  const verdict = scanVerdict(scan, design);
  const tooBig = payload ? utf8ByteLength(payload) > BYTE_CAPACITY[design.errorCorrection] : false;

  // Never export a stale render while a newer one is on its way.
  const exportRequest: ExportRequest | null =
    art && payload && encoded.ok && !rendering
      ? {
          art,
          design,
          baseName: fileLabel(type, encoded.values),
          typeId: type.id,
          caption: type.label(encoded.values).replace(/^[a-z-]+-/, ""),
          verdict: verdict.verdict,
        }
      : null;

  const saveToHistory = async () => {
    if (!art || !payload || !encoded.ok) return;
    try {
      const canvas = await rasterize(art, 160, { background: design.transparent ? null : "#ffffff" });
      await addHistory({
        typeId: type.id,
        values,
        design,
        payload,
        label: type.label(encoded.values),
        thumbnail: canvas.toDataURL("image/png"),
      });
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
      <div className="mb-8 max-w-2xl sm:mb-10">
        {eyebrow}
        <h1 className="text-[30px] leading-[1.1] font-semibold tracking-[-0.025em] text-balance sm:text-[40px]">
          {heading ?? (
            <>
              Free QR code generator. <span className="text-muted-foreground">Beautiful codes in seconds.</span>
            </>
          )}
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground text-pretty">
          {intro ??
            "Create custom QR codes in 30+ types, from website links and Wi-Fi to contact cards and UPI payments. Free, private and without sign-up: everything is generated in your browser and checked with a real decoder before you download."}
        </p>
      </div>

      <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_300px] md:gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 max-md:contents">
          <Section step={1} title="Choose a type" className="order-1 md:order-none">
            <TypePicker value={type.id} onChange={selectType} />
          </Section>

          <Section
            className="order-1 md:order-none"
            step={2}
            title={`${type.name} details`}
            description={type.output === "hosted" ? undefined : type.description}
          >
            {type.output === "hosted" && (
              <div className="mb-4 flex gap-2.5 rounded-xl bg-accent-soft px-3 py-2.5 text-[12.5px] leading-snug text-accent">
                <Globe2 className="mt-px size-4 shrink-0" aria-hidden />
                <p>
                  <span className="font-semibold">Hosted page.</span> Scanning opens a clean page on qr.saisanith.in.
                  Your content is stored inside the QR link itself, never on our servers, so it works forever with no
                  account.
                </p>
              </div>
            )}
            {hydrated ? (
              <TypeForm
                key={`${type.id}-${formKey}`}
                type={type}
                initialValues={initialValues}
                onValuesChange={onValuesChange}
              />
            ) : (
              <div className="grid gap-3" aria-hidden>
                <div className="h-4 w-24 animate-pulse rounded bg-surface-muted" />
                <div className="h-10 animate-pulse rounded-[10px] bg-surface-muted" />
              </div>
            )}
          </Section>

          <Section
            step={3}
            title="Customise"
            description="Colours, patterns, logo and frame. The preview updates as you go."
            className="order-3 md:order-none"
          >
            <DesignPanel design={design} onDesign={setDesign} />
          </Section>
        </div>

        <aside aria-label="Preview and download" className="order-2 min-w-0 md:order-none md:[@media(min-height:46rem)]:sticky md:[@media(min-height:46rem)]:top-20">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 rounded-2xl border border-border bg-surface p-4 shadow-card sm:p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Preview</h2>
              {art && (
                <Tooltip
                  content={`QR version ${art.version} · ${art.modules}×${art.modules} modules · error correction ${design.errorCorrection}`}
                >
                  <span className="rounded-full bg-surface-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                    v{art.version} · {design.errorCorrection}
                  </span>
                </Tooltip>
              )}
            </div>

            <div className="relative">
              {previewUrl && art ? (
                <div
                  className={cn(
                    "flex aspect-square w-full items-center justify-center rounded-2xl p-5",
                    design.transparent ? "checkerboard" : "bg-surface-muted/60",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt={`QR code for ${type.name}`}
                    className={cn(
                      "max-h-full max-w-full object-contain drop-shadow-[0_1px_1px_rgb(0_0_0/0.04)] transition-opacity duration-200",
                      rendering && "opacity-70",
                    )}
                    style={{ aspectRatio: `${art.width} / ${art.height}` }}
                    data-testid="qr-preview"
                  />
                </div>
              ) : error ? (
                <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-danger/40 bg-danger-soft p-6 text-center text-[13px] text-danger">
                  {error}
                </div>
              ) : (
                <EmptyPreview type={type} />
              )}
              {rendering && !art && payload && (
                <LoaderCircle className="absolute top-1/2 left-1/2 size-5 -translate-1/2 animate-spin text-muted-foreground" />
              )}
            </div>

            {payload && art && <ScanStatus scan={scan} design={design} />}
            {tooBig && (
              <p className="text-[12.5px] text-danger">
                Content exceeds QR capacity at level {design.errorCorrection}.
              </p>
            )}
            {payload && <Payload payload={payload} type={type} />}

            <div className="h-px bg-border" />
            <ExportPanel request={exportRequest} onDesign={setDesign} onExported={saveToHistory} />
          </div>
        </aside>
      </div>
    </div>
  );
}
