"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Download, KeyRound, LoaderCircle, Palette, Pause, Play, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/controls";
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
import { buildFilename, downloadBlob, pngBlob } from "@/lib/export/files";
import { DEFAULT_DESIGN, type Design } from "@/lib/qr/design";
import { renderArtwork, svgToDataUrl } from "@/lib/qr/render";
import { checkRedirectDestination } from "@/lib/security/url";
import { handoffToStudio, loadDesignDraft, removeDynamicRef, type DynamicCodeRef } from "@/lib/storage/local";
import { cn } from "@/lib/utils";
import { ApiError, dynamicApi, manageUrl, shortUrl, type DynamicLink } from "./api";

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  return {
    copied,
    copy: async (key: string, text: string) => {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(null), 1500);
    },
  };
}

function formatWhen(iso: string | null) {
  if (!iso) return "Never";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}

export function DynamicCard({ refInfo, onRemoved }: { refInfo: DynamicCodeRef; onRemoved: () => void }) {
  const router = useRouter();
  const [link, setLink] = useState<DynamicLink | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [destination, setDestination] = useState("");
  const [saving, setSaving] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [design, setDesign] = useState<Design>(DEFAULT_DESIGN);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { copied, copy } = useCopy();
  const url = shortUrl(refInfo.slug);

  useEffect(() => {
    dynamicApi
      .get(refInfo.slug, refInfo.token)
      .then(({ link }) => {
        setLink(link);
        setDestination(link.destination);
      })
      .catch((err: ApiError) =>
        setLoadError(
          err.status === 404 ? "This code no longer exists or this browser's access was revoked." : err.message,
        ),
      );
    void loadDesignDraft().then((d) => d && setDesign({ ...d, logo: d.logo }));
  }, [refInfo.slug, refInfo.token]);

  useEffect(() => {
    let alive = true;
    renderArtwork(url, design)
      .then((art) => alive && setPreview(svgToDataUrl(art.svg)))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [url, design]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = checkRedirectDestination(destination);
    if (!check.ok) {
      setFieldError(check.reason);
      return;
    }
    setFieldError(null);
    setSaving(true);
    try {
      const { link: updated } = await dynamicApi.update(refInfo.slug, refInfo.token, { destination: check.url });
      setLink(updated);
      setDestination(updated.destination);
      toast.success("Destination updated", { description: "The printed code now opens the new link." });
    } catch (err) {
      setFieldError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const toggle = async () => {
    if (!link) return;
    try {
      const { link: updated } = await dynamicApi.update(refInfo.slug, refInfo.token, { disabled: !link.disabled });
      setLink(updated);
      toast(updated.disabled ? "Code paused" : "Code active again");
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const remove = async () => {
    try {
      await dynamicApi.remove(refInfo.slug, refInfo.token);
      await removeDynamicRef(refInfo.slug);
      toast("Dynamic code deleted");
      onRemoved();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const downloadPng = async () => {
    const art = await renderArtwork(url, design);
    downloadBlob(
      await pngBlob(art, 2048, design.transparent),
      buildFilename(`dynamic-${refInfo.title || refInfo.slug}`, "png"),
    );
    trackGeneration("dynamic-download", "url");
  };

  if (loadError) {
    return (
      <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-4 text-[13.5px]">
        <div>
          <p className="font-medium">{refInfo.title || refInfo.slug}</p>
          <p className="text-muted-foreground">{loadError}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={async () => {
            await removeDynamicRef(refInfo.slug);
            onRemoved();
          }}
        >
          Forget
        </Button>
      </div>
    );
  }

  return (
    <article className="grid gap-4 rounded-2xl border border-border bg-surface p-4 shadow-soft sm:grid-cols-[132px_minmax(0,1fr)] sm:p-5">
      <div
        className={cn(
          "flex aspect-square items-center justify-center rounded-xl p-2",
          design.transparent ? "checkerboard" : "bg-surface-muted/60",
          link?.disabled && "opacity-40 grayscale",
        )}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt={`Dynamic QR code for ${url}`} className="max-h-full max-w-full" />
        ) : (
          <LoaderCircle className="size-4 animate-spin text-muted-foreground" />
        )}
      </div>
      <div className="grid min-w-0 content-start gap-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-semibold tracking-tight">
              {link?.title || refInfo.title || "Untitled code"}
            </h3>
            <button
              type="button"
              onClick={() => copy("short", url)}
              className="inline-flex items-center gap-1.5 font-mono text-[12.5px] text-muted-foreground hover:text-foreground"
            >
              {url.replace(/^https:\/\//, "")}
              {copied === "short" ? <Check className="size-3" /> : <Copy className="size-3" />}
            </button>
          </div>
          {link && (
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[11.5px] font-medium",
                link.disabled ? "bg-warning-soft text-warning" : "bg-success-soft text-success",
              )}
            >
              {link.disabled ? "Paused" : "Active"}
            </span>
          )}
        </div>

        {!link ? (
          <div className="h-10 animate-pulse rounded-[10px] bg-surface-muted" />
        ) : (
          <>
            <form onSubmit={save} className="grid gap-1.5">
              <label htmlFor={`dest-${refInfo.slug}`} className="text-[12.5px] font-medium text-muted-foreground">
                Destination
              </label>
              <div className="flex gap-2">
                <Input
                  id={`dest-${refInfo.slug}`}
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  aria-invalid={fieldError ? true : undefined}
                  inputMode="url"
                  spellCheck={false}
                />
                <Button type="submit" disabled={saving || destination.trim() === link.destination}>
                  {saving ? <LoaderCircle className="animate-spin" /> : "Save"}
                </Button>
              </div>
              {fieldError && <p className="text-[12.5px] text-danger">{fieldError}</p>}
            </form>
            <dl className="flex flex-wrap gap-x-6 gap-y-1 text-[12.5px]">
              <div className="flex gap-1.5">
                <dt className="text-muted-foreground">Scans</dt>
                <dd className="font-medium tabular-nums">{link.scanCount.toLocaleString()}</dd>
              </div>
              <div className="flex gap-1.5">
                <dt className="text-muted-foreground">Last scan</dt>
                <dd className="font-medium">{formatWhen(link.lastScannedAt)}</dd>
              </div>
            </dl>
            <div className="flex flex-wrap gap-1">
              <Button variant="outline" size="sm" onClick={downloadPng}>
                <Download /> PNG
              </Button>
              <Tooltip content="Customise and export in the studio">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    handoffToStudio({ typeId: "url", values: { url }, design });
                    router.push("/");
                  }}
                >
                  <Palette /> Design
                </Button>
              </Tooltip>
              <Tooltip content="A private link that lets you manage this code from another device. Keep it secret.">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => copy("manage", manageUrl(refInfo.slug, refInfo.token))}
                >
                  {copied === "manage" ? <Check /> : <KeyRound />} Management link
                </Button>
              </Tooltip>
              <Button variant="ghost" size="sm" onClick={toggle}>
                {link.disabled ? <Play /> : <Pause />} {link.disabled ? "Resume" : "Pause"}
              </Button>
              <Button variant="ghost" size="sm" className="hover:text-danger" onClick={() => setConfirmDelete(true)}>
                <Trash2 /> Delete
              </Button>
            </div>
          </>
        )}
      </div>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this dynamic code?</DialogTitle>
            <DialogDescription>
              Printed copies of this QR code will stop working immediately. This can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={remove}>
              Delete code
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </article>
  );
}
