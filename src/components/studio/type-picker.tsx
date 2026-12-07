"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { TypeIcon } from "@/components/brand/type-icon";
import { CATEGORIES, QR_TYPES, type CategoryId, type QRTypeDef } from "@/lib/qr/registry";
import { cn } from "@/lib/utils";

const POPULAR = ["url", "wifi", "vcard", "whatsapp", "upi", "links", "email", "text"];

type Filter = "popular" | CategoryId;

export function TypePicker({ value, onChange }: { value: string; onChange: (type: QRTypeDef) => void }) {
  const [filter, setFilter] = useState<Filter>(() => {
    if (POPULAR.includes(value)) return "popular";
    return QR_TYPES.find((t) => t.id === value)?.category ?? "popular";
  });
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) {
      return QR_TYPES.filter((t) =>
        [t.name, t.description, ...(t.keywords ?? [])].some((s) => s.toLowerCase().includes(q)),
      );
    }
    if (filter === "popular") return POPULAR.map((id) => QR_TYPES.find((t) => t.id === id)!);
    return QR_TYPES.filter((t) => t.category === filter);
  }, [filter, query]);

  const filters: { id: Filter; label: string }[] = [{ id: "popular", label: "Popular" }, ...CATEGORIES];

  return (
    <div className="@container grid grid-cols-[minmax(0,1fr)] gap-3">
      <div className="flex min-w-0 flex-col gap-2.5 @[34rem]:flex-row @[34rem]:items-center">
        <div
          role="tablist"
          aria-label="QR type categories"
          className="scrollbar-none relative -mx-1 flex gap-1 overflow-x-auto px-1 @[34rem]:min-w-0 @[34rem]:flex-1"
        >
          {filters.map((f) => {
            const active = !query && filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setFilter(f.id);
                  setQuery("");
                }}
                className={cn(
                  "shrink-0 rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent/30",
                  active
                    ? "bg-foreground text-white"
                    : "text-muted-foreground hover:bg-surface-muted hover:text-foreground",
                )}
              >
                {f.label}
              </button>
            );
          })}
        </div>
        <label className="relative block @[34rem]:w-48 @[34rem]:shrink-0">
          <span className="sr-only">Search QR types</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-subtle-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search types"
            className="h-8 w-full rounded-full border border-border bg-surface pr-8 pl-8 text-[13px] shadow-soft outline-none placeholder:text-subtle-foreground focus-visible:border-accent/60 focus-visible:ring-[3px] focus-visible:ring-accent/12 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery("")}
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-0.5 text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </label>
      </div>

      <div role="radiogroup" aria-label="QR type" className="grid grid-cols-1 gap-2 @[18rem]:grid-cols-2 @[38rem]:grid-cols-4">
        {visible.map((t) => {
          const selected = t.id === value;
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(t)}
              className={cn(
                "group flex min-h-[60px] items-start gap-2.5 rounded-xl border p-2.5 text-left transition-[border-color,background-color,box-shadow] outline-none focus-visible:ring-2 focus-visible:ring-accent/30",
                selected
                  ? "border-foreground/80 bg-surface shadow-[0_0_0_1px_rgb(26_25_23/0.8)]"
                  : "border-border bg-surface/60 hover:border-border-strong hover:bg-surface",
              )}
            >
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                  selected
                    ? "bg-foreground text-white"
                    : "bg-surface-muted text-foreground/80 group-hover:text-foreground",
                )}
              >
                <TypeIcon name={t.icon} className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[13.5px] font-medium leading-5">{t.name}</span>
                <span className="block truncate text-[12px] leading-4 text-muted-foreground">{t.description}</span>
              </span>
            </button>
          );
        })}
        {visible.length === 0 && (
          <p className="col-span-full rounded-xl border border-dashed border-border px-4 py-6 text-center text-[13px] text-muted-foreground">
            No QR types match “{query}”. Try{" "}
            <button
              type="button"
              className="text-accent underline-offset-4 hover:underline"
              onClick={() => setQuery("")}
            >
              all types
            </button>
            , or use Plain text or Custom URL.
          </p>
        )}
      </div>
    </div>
  );
}
