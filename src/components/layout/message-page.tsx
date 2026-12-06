import Link from "next/link";
import { Button } from "@/components/ui/button";

export function MessagePage({
  eyebrow,
  title,
  children,
  action = { href: "/", label: "Create a QR code" },
}: {
  eyebrow?: string;
  title: string;
  children: React.ReactNode;
  action?: { href: string; label: string } | null;
}) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-start px-4 py-20 sm:px-6 sm:py-28">
      {eyebrow && <p className="mb-3 font-mono text-[12px] tracking-wide text-muted-foreground">{eyebrow}</p>}
      <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.02em]">{title}</h1>
      <div className="mt-3 text-[15px] leading-relaxed text-muted-foreground">{children}</div>
      {action && (
        <Button asChild className="mt-7">
          <Link href={action.href}>{action.label}</Link>
        </Button>
      )}
    </div>
  );
}
