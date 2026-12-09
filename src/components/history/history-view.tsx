"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, History as HistoryIcon, Palette, PencilLine, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { TypeIcon } from "@/components/brand/type-icon";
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
import { trackGeneration } from "@/lib/analytics/track";
import { buildFilename, downloadBlob, pngBlob } from "@/lib/export/files";
import { fileLabel, getType } from "@/lib/qr/registry";
import { renderArtwork } from "@/lib/qr/render";
import {
  clearHistory,
  handoffToStudio,
  listHistory,
  loadDraft,
  removeHistory,
  type HistoryEntry,
} from "@/lib/storage/local";

function relativeTime(ts: number): string {
  const diff = Date.now() - ts;
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return rtf.format(-mins, "minute");
  const hours = Math.round(mins / 60);
  if (hours < 24) return rtf.format(-hours, "hour");
  const days = Math.round(hours / 24);
  if (days < 30) return rtf.format(-days, "day");
  return new Date(ts).toLocaleDateString();
}

export function HistoryView() {
  const router = useRouter();
  const [items, setItems] = useState<HistoryEntry[] | null>(null);
  const [query, setQuery] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);

  const refresh = useCallback(() => void listHistory().then(setItems), []);
  useEffect(() => {
    refresh();
  }, [refresh]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!items) return [];
    if (!q) return items;
    return items.filter((i) => [i.label, i.payload, getType(i.typeId).name].some((s) => s.toLowerCase().includes(q)));
  }, [items, query]);

  const open = (entry: HistoryEntry) => {
    handoffToStudio({ typeId: entry.typeId, values: entry.values, design: entry.design });
    router.push("/");
  };

  const reuseDesign = async (entry: HistoryEntry) => {
    const draft = await loadDraft();
    handoffToStudio({
      typeId: draft?.typeId ?? entry.typeId,
      values: draft?.values ?? entry.values,
      design: entry.design,
    });
    router.push("/");
  };

  const quickDownload = async (entry: HistoryEntry) => {
    try {
      const art = await renderArtwork(entry.payload, entry.design);
      const blob = await pngBlob(art, 2048, entry.design.transparent);
      downloadBlob(blob, buildFilename(fileLabel(getType(entry.typeId), entry.values), "png"));
      trackGeneration("history", entry.typeId);
    } catch {
      toast.error("Couldn't regenerate this code.");
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.02em]">History</h1>
          <p className="mt-1.5 text-[14.5px] text-muted-foreground">
            Codes you&apos;ve downloaded, kept privately in this browser.
          </p>
        </div>
        {items && items.length > 0 && (
          <div className="flex gap-2">
            <label className="relative block">
              <span className="sr-only">Search history</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-subtle-foreground" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search"
                className="h-9 w-full rounded-[10px] border border-border bg-surface pr-3 pl-8 text-[13.5px] shadow-soft outline-none focus-visible:border-accent/60 focus-visible:ring-[3px] focus-visible:ring-accent/12 sm:w-56"
              />
            </label>
            <Button variant="outline" onClick={() => setConfirmClear(true)}>
              Clear
            </Button>
          </div>
        )}
      </div>

      {items === null ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="h-[104px] animate-pulse rounded-2xl bg-surface-muted" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-border-strong/70 px-6 py-16 text-center">
          <span className="mb-4 flex size-11 items-center justify-center rounded-xl bg-surface shadow-card">
            <HistoryIcon className="size-5" />
          </span>
          <p className="text-[15px] font-medium">No history yet</p>
          <p className="mt-1 max-w-sm text-[13.5px] text-muted-foreground">
            Every QR code you download is saved here so you can reopen, restyle or regenerate it later.
          </p>
          <Button asChild className="mt-5">
            <Link href="/">Create a QR code</Link>
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <p className="py-12 text-center text-[14px] text-muted-foreground">Nothing matches “{query}”.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((entry) => {
            const type = getType(entry.typeId);
            return (
              <li
                key={entry.id}
                className="group flex gap-3.5 rounded-2xl border border-border bg-surface p-3 shadow-soft transition-shadow hover:shadow-card"
              >
                <button
                  type="button"
                  onClick={() => open(entry)}
                  className="checkerboard flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
                  aria-label={`Open ${entry.label} in the studio`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={entry.thumbnail} alt="" className="max-h-full max-w-full object-contain" />
                </button>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
                    <TypeIcon name={type.icon} className="size-3.5" />
                    {type.name} · {relativeTime(entry.updatedAt)}
                  </div>
                  <p className="mt-1 truncate text-[14px] font-medium" title={entry.payload}>
                    {entry.label.replace(/^[a-z-]+-/, "") || type.name}
                  </p>
                  <div className="mt-auto flex gap-0.5 pt-1.5">
                    <Tooltip content="Edit in studio">
                      <Button variant="ghost" size="icon-sm" onClick={() => open(entry)} aria-label="Edit in studio">
                        <PencilLine />
                      </Button>
                    </Tooltip>
                    <Tooltip content="Download PNG again">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => quickDownload(entry)}
                        aria-label="Download PNG again"
                      >
                        <Download />
                      </Button>
                    </Tooltip>
                    <Tooltip content="Reuse this design">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => reuseDesign(entry)}
                        aria-label="Reuse this design"
                      >
                        <Palette />
                      </Button>
                    </Tooltip>
                    <Tooltip content="Remove">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="ml-auto hover:text-danger"
                        onClick={async () => {
                          await removeHistory(entry.id);
                          refresh();
                        }}
                        aria-label="Remove from history"
                      >
                        <Trash2 />
                      </Button>
                    </Tooltip>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={confirmClear} onOpenChange={setConfirmClear}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Clear all history?</DialogTitle>
            <DialogDescription>
              This removes every saved code from this browser. It can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmClear(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                await clearHistory();
                setConfirmClear(false);
                refresh();
              }}
            >
              Clear history
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
