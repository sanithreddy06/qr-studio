import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { breadcrumbJsonLd, serializeJsonLd, type Crumb } from "@/lib/seo";
import { cn } from "@/lib/utils";

/** Structured data, rendered server-side as a plain JSON-LD script. */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}

/** Visible breadcrumb trail plus matching BreadcrumbList structured data. */
export function Breadcrumbs({ crumbs, className }: { crumbs: Crumb[]; className?: string }) {
  return (
    <>
      <nav aria-label="Breadcrumb" className={cn("text-[12.5px] text-muted-foreground", className)}>
        <ol className="flex flex-wrap items-center gap-1">
          {crumbs.map((c, i) => {
            const last = i === crumbs.length - 1;
            return (
              <li key={c.path} className="inline-flex items-center gap-1">
                {last ? (
                  <span aria-current="page" className="text-foreground/80">
                    {c.name}
                  </span>
                ) : (
                  <>
                    <Link href={c.path} className="hover:text-foreground">
                      {c.name}
                    </Link>
                    <ChevronRight className="size-3 text-subtle-foreground" aria-hidden />
                  </>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      <JsonLd data={breadcrumbJsonLd(crumbs)} />
    </>
  );
}

export function ContentSection({
  title,
  id,
  children,
  className,
}: {
  title: string;
  id?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={id} className={cn("grid gap-3", className)}>
      <h2 id={id} className="text-[20px] leading-snug font-semibold tracking-[-0.015em]">
        {title}
      </h2>
      <div className="grid gap-3 text-[15px] leading-relaxed text-foreground/80">{children}</div>
    </section>
  );
}

export type Faq = { q: string; a: React.ReactNode };

export function FaqList({ faqs, title = "Frequently asked questions" }: { faqs: Faq[]; title?: string }) {
  return (
    <ContentSection title={title} id="faq">
      <div className="divide-y divide-border rounded-2xl border border-border bg-surface shadow-card">
        {faqs.map((f) => (
          <details key={f.q} className="group px-4 py-3.5 sm:px-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-medium text-foreground [&::-webkit-details-marker]:hidden">
              <h3 className="text-[15px] font-medium">{f.q}</h3>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
            </summary>
            <div className="mt-2 text-[14.5px] leading-relaxed text-foreground/75">{f.a}</div>
          </details>
        ))}
      </div>
    </ContentSection>
  );
}

export type RelatedLink = { href: string; title: string; description: string };

export function LinkGrid({ links, title, id }: { links: RelatedLink[]; title: string; id?: string }) {
  return (
    <ContentSection title={title} id={id}>
      <ul className="grid gap-3 sm:grid-cols-2">
        {links.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className="group flex h-full flex-col rounded-2xl border border-border bg-surface p-4 shadow-card transition-colors hover:border-border-strong"
            >
              <span className="inline-flex items-center gap-1 text-[14.5px] font-semibold text-foreground">
                {l.title}
                <ChevronRight className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </span>
              <span className="mt-1 text-[13.5px] leading-snug text-muted-foreground">{l.description}</span>
            </Link>
          </li>
        ))}
      </ul>
    </ContentSection>
  );
}

export function Steps({ steps }: { steps: React.ReactNode[] }) {
  return (
    <ol className="grid gap-2.5">
      {steps.map((s, i) => (
        <li key={i} className="flex gap-3">
          <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-foreground text-[11px] font-semibold text-white tabular-nums">
            {i + 1}
          </span>
          <span>{s}</span>
        </li>
      ))}
    </ol>
  );
}

export function Bullets({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="grid list-disc gap-1.5 pl-5 marker:text-subtle-foreground">
      {items.map((s, i) => (
        <li key={i}>{s}</li>
      ))}
    </ul>
  );
}

export function InlineLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="font-medium text-accent underline-offset-4 hover:underline">
      {children}
    </Link>
  );
}

/** The readable content column under a tool, or the body of a guide. */
export function ContentColumn({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("mx-auto grid max-w-3xl gap-12 px-4 pb-20 sm:px-6", className)}>{children}</div>;
}

/** A jump link back up to the tool on the same page. */
export function ToolAnchorLink({ children }: { children: React.ReactNode }) {
  return (
    <a href="#main" className="font-medium text-accent underline-offset-4 hover:underline">
      {children}
    </a>
  );
}
