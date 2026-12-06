import Link from "next/link";
import { cn } from "@/lib/utils";
import { MARK_SIZE, MARK_SVG_INNER } from "./mark-data";

/** The QR Studio mark — a real QR code that opens qr.saisanith.in. */
export function Mark({ className, title = "QR Studio" }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox={`0 0 ${MARK_SIZE} ${MARK_SIZE}`}
      role="img"
      aria-label={title}
      className={cn(
        "size-7 rounded-[22%] shadow-[0_0_0_1px_rgb(26_25_23/0.08),0_1px_2px_rgb(26_25_23/0.08)]",
        className,
      )}
      dangerouslySetInnerHTML={{ __html: MARK_SVG_INNER }}
    />
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={cn(
        "group inline-flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent/30",
        className,
      )}
      aria-label="QR Studio home"
    >
      <Mark className="size-7 transition-transform duration-300 group-hover:rotate-[-4deg]" />
      <span className="hidden text-[15px] font-semibold tracking-[-0.01em] sm:inline">
        QR <span className="text-muted-foreground">Studio</span>
      </span>
    </Link>
  );
}
