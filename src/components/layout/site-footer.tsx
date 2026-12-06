import Link from "next/link";
import { Mark } from "@/components/brand/logo";
import { REPO_URL } from "@/lib/utils";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border/70">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-[13px] text-muted-foreground sm:flex-row sm:items-center sm:px-6">
        <div className="flex items-center gap-2.5">
          <Mark className="size-5 shadow-none" />
          <span>
            QR Studio — free, private, no sign-up. Built by{" "}
            <a href="https://saisanith.in" className="text-foreground underline-offset-4 hover:underline">
              Sai Sanith
            </a>
            .
          </span>
        </div>
        <nav aria-label="Footer" className="flex gap-5 sm:ml-auto">
          <Link href="/privacy" className="hover:text-foreground">
            Privacy
          </Link>
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="hover:text-foreground">
            Source
          </a>
        </nav>
      </div>
    </footer>
  );
}
