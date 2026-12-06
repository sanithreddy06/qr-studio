"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/controls";

const HEX = /^#[0-9a-fA-F]{6}$/;

export function ColorField({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const [draft, setDraft] = useState(value);
  const [synced, setSynced] = useState(value);
  if (synced !== value) {
    // Adopt external changes (templates, presets) into the text field.
    setSynced(value);
    setDraft(value);
  }

  const commit = (raw: string) => {
    let v = raw.trim();
    if (!v.startsWith("#")) v = `#${v}`;
    if (/^#[0-9a-fA-F]{3}$/.test(v)) v = `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`;
    if (HEX.test(v)) {
      if (v.toLowerCase() !== value.toLowerCase()) onChange(v.toLowerCase());
      setDraft(v.toLowerCase());
    }
    else setDraft(value);
  };

  return (
    <div className={cn("grid gap-1.5", disabled && "pointer-events-none opacity-45")}>
      <Label htmlFor={id}>{label}</Label>
      <div className="flex h-10 items-center gap-2 rounded-[10px] border border-border bg-surface pr-2 pl-1.5 shadow-soft transition-[border-color,box-shadow] focus-within:border-accent/60 focus-within:ring-[3px] focus-within:ring-accent/12 hover:border-border-strong">
        <span
          className="relative size-7 shrink-0 overflow-hidden rounded-[7px] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)]"
          style={{ background: value }}
        >
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-label={`${label} picker`}
            disabled={disabled}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </span>
        <input
          id={id}
          value={draft.toUpperCase()}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && commit((e.target as HTMLInputElement).value)}
          spellCheck={false}
          maxLength={7}
          disabled={disabled}
          className="w-full min-w-0 bg-transparent font-mono text-[13px] tracking-wide outline-none"
        />
      </div>
    </div>
  );
}

/** Small visual previews for module shapes. */
export function ShapeGlyph({ kind }: { kind: string }) {
  const cells = [
    [1, 1, 0],
    [0, 1, 1],
    [1, 0, 1],
  ];
  const s = 7;
  const g = 1;
  const shape = (x: number, y: number, key: string) => {
    const px = x * (s + g) + 1;
    const py = y * (s + g) + 1;
    switch (kind) {
      case "dots":
        return <circle key={key} cx={px + s / 2} cy={py + s / 2} r={s / 2} />;
      case "rounded":
        return <rect key={key} x={px} y={py} width={s} height={s} rx={2} />;
      case "extra-rounded":
        return <rect key={key} x={px} y={py} width={s} height={s} rx={3.2} />;
      case "classy":
        return (
          <path
            key={key}
            d={`M${px} ${py}h${s * 0.6}a${s * 0.4} ${s * 0.4} 0 0 1 ${s * 0.4} ${s * 0.4}v${s * 0.6}h-${s * 0.6}a${s * 0.4} ${s * 0.4} 0 0 1 -${s * 0.4} -${s * 0.4}z`}
          />
        );
      case "classy-rounded":
        return (
          <path key={key} d={`M${px + 2} ${py}h${s - 2}v${s - 2}a2 2 0 0 1 -2 2h-${s - 2}v-${s - 2}a2 2 0 0 1 2 -2z`} />
        );
      default:
        return <rect key={key} x={px} y={py} width={s} height={s} />;
    }
  };
  return (
    <svg viewBox="0 0 25 25" className="size-6" fill="currentColor" aria-hidden>
      {cells.flatMap((row, y) => row.map((on, x) => (on ? shape(x, y, `${x}-${y}`) : null)))}
    </svg>
  );
}

export function CornerGlyph({ square, dot }: { square: string; dot: string }) {
  const outerRx = square === "dot" ? 11 : square === "extra-rounded" ? 6 : 0;
  const innerRx = dot === "dot" ? 4 : 0;
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
      <rect x="1.5" y="1.5" width="21" height="21" rx={outerRx} fill="none" stroke="currentColor" strokeWidth="3" />
      <rect x="7.5" y="7.5" width="9" height="9" rx={innerRx} fill="currentColor" />
    </svg>
  );
}

export function OptionGrid<T extends string>({
  label,
  value,
  options,
  onChange,
  render,
  columns = 3,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
  render?: (v: T) => React.ReactNode;
  columns?: number;
}) {
  return (
    <div className="grid gap-2">
      <span className="text-[13px] font-medium" id={`${label}-label`}>
        {label}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={`${label}-label`}
        className="grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {options.map((o) => {
          const active = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(o.value)}
              className={cn(
                "flex h-[60px] flex-col items-center justify-center gap-1 rounded-xl border text-[11.5px] font-medium transition-[border-color,background-color,box-shadow] outline-none focus-visible:ring-2 focus-visible:ring-accent/30",
                active
                  ? "border-foreground/80 bg-surface text-foreground shadow-[0_0_0_1px_rgb(26_25_23/0.8)]"
                  : "border-border bg-surface/60 text-muted-foreground hover:border-border-strong hover:text-foreground",
              )}
            >
              {render?.(o.value)}
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function SettingRow({
  label,
  description,
  children,
  htmlFor,
}: {
  label: string;
  description?: string;
  children: React.ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="grid gap-0.5">
        <Label htmlFor={htmlFor}>{label}</Label>
        {description && <p className="text-[12.5px] leading-snug text-muted-foreground">{description}</p>}
      </div>
      {children}
    </div>
  );
}
