import Link from "next/link";
import { Mark } from "@/components/brand/logo";
import { GUIDES_INDEX, GUIDE_PAGES, TOOL_PAGES } from "@/lib/site-pages";

const GROUPS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "Generators",
    links: [
      { href: "/", label: "QR code generator" },
      ...Object.values(TOOL_PAGES).map((p) => ({ href: p.path, label: p.name })),
      { href: "/dynamic", label: "Dynamic QR codes" },
    ],
  },
  {
    title: "Guides",
    links: [
      ...Object.values(GUIDE_PAGES).map((g) => ({ href: g.path, label: g.name })),
      { href: GUIDES_INDEX.path, label: "All guides" },
    ],
  },
  {
    title: "QR Studio",
    links: [
      { href: "/history", label: "History" },
      { href: "/privacy", label: "Privacy" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border/70 pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-[13px] text-muted-foreground sm:px-6">
        <nav aria-label="Footer" className="grid gap-8 sm:grid-cols-3">
          {GROUPS.map((g) => (
            <div key={g.title}>
              <p className="mb-2.5 text-[12px] font-semibold tracking-wide text-foreground/80 uppercase">{g.title}</p>
              <ul className="grid gap-1.5">
                {g.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="hover:text-foreground">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="flex items-center gap-2.5 border-t border-border/70 pt-6">
          <Mark className="size-5 shadow-none" />
          <span>
            QR Studio — free, private, no sign-up. Built by{" "}
            <a href="https://saisanith.in" className="text-foreground underline-offset-4 hover:underline">
              Sai Sanith
            </a>
            .
          </span>
        </div>
      </div>
    </footer>
  );
}
