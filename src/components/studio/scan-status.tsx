"use client";

import { CircleAlert, CircleCheck, LoaderCircle, TriangleAlert } from "lucide-react";
import { contrastReport, type Design } from "@/lib/qr/design";
import { cn } from "@/lib/utils";
import type { ScanState } from "./use-artwork";

export type Verdict = "pending" | "good" | "warning" | "bad";

export function scanVerdict(scan: ScanState, design: Design): { verdict: Verdict; title: string; detail: string } {
  if (scan.status === "idle" || scan.status === "checking") {
    return {
      verdict: "pending",
      title: "Checking scan…",
      detail: "Decoding the code to make sure it reads correctly.",
    };
  }
  if (scan.status === "unreadable") {
    return {
      verdict: "bad",
      title: "Won't scan reliably",
      detail:
        "Our decoder couldn't read this design. Increase contrast, shrink the logo, raise error correction, or try a simpler pattern.",
    };
  }
  if (scan.status === "mismatch") {
    return {
      verdict: "bad",
      title: "Scan mismatch",
      detail: "The code decoded to different content than expected. Try a different design.",
    };
  }
  if (scan.status === "inverted") {
    return {
      verdict: "warning",
      title: "Scans on some phones",
      detail: "Light-on-dark codes are read by iPhone and most Android cameras, but some scanner apps can't read them.",
    };
  }
  const contrast = contrastReport(design);
  if (contrast.level !== "good") {
    return {
      verdict: "warning",
      title: "Scannable, low contrast",
      detail: `Decoded correctly, but contrast is ${contrast.ratio.toFixed(1)}:1. Printed or in poor light it may struggle.`,
    };
  }
  return { verdict: "good", title: "Scannable", detail: "Verified: the code decodes back to exactly your content." };
}

export function ScanStatus({ scan, design }: { scan: ScanState; design: Design }) {
  const { verdict, title, detail } = scanVerdict(scan, design);
  const Icon =
    verdict === "pending"
      ? LoaderCircle
      : verdict === "good"
        ? CircleCheck
        : verdict === "warning"
          ? TriangleAlert
          : CircleAlert;
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-[12.5px] leading-snug",
        verdict === "pending" && "bg-surface-muted text-muted-foreground",
        verdict === "good" && "bg-success-soft text-success",
        verdict === "warning" && "bg-warning-soft text-warning",
        verdict === "bad" && "bg-danger-soft text-danger",
      )}
    >
      <Icon className={cn("mt-px size-4 shrink-0", verdict === "pending" && "animate-spin")} aria-hidden />
      <span>
        <span className="font-semibold">{title}</span>
        <span className="block text-current/80">{detail}</span>
      </span>
    </div>
  );
}
