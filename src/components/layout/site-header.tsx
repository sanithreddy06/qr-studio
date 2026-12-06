"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { GitHub } from "@/components/brand/type-icon";
import { REPO_URL, cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Create" },
  { href: "/bulk", label: "Bulk" },
  { href: "/dynamic", label: "Dynamic" },
  { href: "/history", label: "History" },
];

export function SiteHeader() {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:px-6">
        <Logo />
        <nav aria-label="Main" className="ml-auto flex items-center gap-0.5 sm:ml-8">
          {NAV.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-lg px-2.5 py-1.5 text-[13.5px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent/30",
                  active ? "bg-surface-muted text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <a
          href={REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-auto hidden rounded-lg p-2 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground sm:inline-flex"
          aria-label="Source code on GitHub"
        >
          <GitHub className="size-[18px]" />
        </a>
      </div>
    </header>
  );
}
