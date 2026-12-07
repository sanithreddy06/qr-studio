"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarPlus, Globe, Mail, MapPin, Phone, Smartphone, UserPlus } from "lucide-react";
import { Mark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { decodeHostedDocument } from "@/lib/hosted/codec";
import type { AppDoc, CardDoc, EventDoc, HostedDocument, LinksDoc, MenuDoc, ProductDoc } from "@/lib/hosted/schemas";
import { buildIcsFile, cleanPhone, encodeVCard, parseLocalDateTime } from "@/lib/qr/encoders";
import { downloadBlob } from "@/lib/export/files";
import { slugify } from "@/lib/utils";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-8rem)] w-full max-w-md flex-col px-4 py-8 sm:py-14">
      <article className="min-w-0 rounded-3xl border border-border bg-surface p-6 shadow-card sm:p-8">{children}</article>
      <Link
        href="/"
        className="mx-auto mt-6 inline-flex items-center gap-2 text-[12.5px] text-muted-foreground hover:text-foreground"
      >
        <Mark className="size-4 shadow-none" /> Made with QR Studio
      </Link>
    </div>
  );
}

function ActionLink({ href, children, icon }: { href: string; children: React.ReactNode; icon?: React.ReactNode }) {
  const external = /^https?:/i.test(href);
  return (
    <a
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer nofollow" : undefined}
      className="group flex items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3.5 text-[15px] font-medium shadow-soft transition-[border-color,box-shadow,transform] outline-none hover:border-border-strong hover:shadow-card focus-visible:ring-2 focus-visible:ring-accent/30 active:scale-[0.99]"
    >
      {icon && <span className="text-muted-foreground">{icon}</span>}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      <ArrowUpRight className="size-4 text-subtle-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
    </a>
  );
}

function hostname(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function LinksPage({ doc }: { doc: LinksDoc }) {
  return (
    <Shell>
      <div className="mb-6 text-center">
        <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-surface-muted text-[22px] font-semibold">
          {doc.title.trim().charAt(0).toUpperCase()}
        </div>
        <h1 className="text-[22px] font-semibold tracking-tight">{doc.title}</h1>
        {doc.bio && <p className="mt-1.5 text-[14.5px] leading-relaxed text-muted-foreground">{doc.bio}</p>}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-2.5">
        {doc.links.map((l, i) => (
          <ActionLink key={i} href={l.url}>
            {l.label}
            <span className="block truncate text-[12px] font-normal text-muted-foreground">{hostname(l.url)}</span>
          </ActionLink>
        ))}
      </div>
    </Shell>
  );
}

function CardPage({ doc }: { doc: CardDoc }) {
  const [first, ...rest] = doc.name.split(" ");
  const saveContact = () => {
    const vcf = encodeVCard({
      firstName: first,
      lastName: rest.join(" "),
      organization: doc.company,
      jobTitle: doc.title,
      email: doc.email,
      mobile: doc.phone,
      website: doc.website,
      note: doc.linkedin ? `LinkedIn: ${doc.linkedin}` : undefined,
    });
    downloadBlob(new Blob([vcf], { type: "text/vcard;charset=utf-8" }), `${slugify(doc.name) || "contact"}.vcf`);
  };
  return (
    <Shell>
      <div className="mb-6">
        <div className="mb-5 flex size-14 items-center justify-center rounded-2xl bg-foreground text-[20px] font-semibold text-white">
          {doc.name
            .split(" ")
            .slice(0, 2)
            .map((s) => s.charAt(0).toUpperCase())
            .join("")}
        </div>
        <h1 className="text-[24px] font-semibold tracking-tight">{doc.name}</h1>
        {(doc.title || doc.company) && (
          <p className="mt-1 text-[15px] text-muted-foreground">
            {[doc.title, doc.company].filter(Boolean).join(" · ")}
          </p>
        )}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-2.5">
        {doc.email && (
          <ActionLink href={`mailto:${doc.email}`} icon={<Mail className="size-4" />}>
            {doc.email}
          </ActionLink>
        )}
        {doc.phone && (
          <ActionLink href={`tel:${cleanPhone(doc.phone)}`} icon={<Phone className="size-4" />}>
            {doc.phone}
          </ActionLink>
        )}
        {doc.website && (
          <ActionLink href={doc.website} icon={<Globe className="size-4" />}>
            {hostname(doc.website)}
          </ActionLink>
        )}
        {doc.linkedin && (
          <ActionLink href={doc.linkedin} icon={<ArrowUpRight className="size-4" />}>
            LinkedIn
          </ActionLink>
        )}
      </div>
      <Button size="lg" className="mt-5 w-full" onClick={saveContact}>
        <UserPlus /> Save contact
      </Button>
    </Shell>
  );
}

function MenuPage({ doc }: { doc: MenuDoc }) {
  const sections = new Map<string, MenuDoc["items"]>();
  for (const item of doc.items) {
    const key = item.section?.trim() || "";
    sections.set(key, [...(sections.get(key) ?? []), item]);
  }
  const cur = doc.currency ?? "";
  return (
    <Shell>
      <header className="mb-6 border-b border-border pb-5 text-center">
        <p className="text-[11px] font-semibold tracking-[0.2em] text-muted-foreground uppercase">Menu</p>
        <h1 className="mt-1.5 text-[26px] font-semibold tracking-tight">{doc.name}</h1>
        {doc.note && <p className="mt-1.5 text-[14px] text-muted-foreground">{doc.note}</p>}
      </header>
      <div className="grid gap-7">
        {[...sections.entries()].map(([section, items]) => (
          <section key={section || "items"}>
            {section && (
              <h2 className="mb-3 text-[13px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                {section}
              </h2>
            )}
            <ul className="grid gap-3.5">
              {items.map((item, i) => (
                <li key={i}>
                  <div className="flex items-baseline gap-2">
                    <span className="text-[15.5px] font-medium">{item.name}</span>
                    <span
                      className="flex-1 translate-y-[-3px] border-b border-dotted border-border-strong"
                      aria-hidden
                    />
                    {item.price && (
                      <span className="text-[15px] font-medium tabular-nums">
                        {/^\d/.test(item.price) ? cur : ""}
                        {item.price}
                      </span>
                    )}
                  </div>
                  {item.description && <p className="mt-0.5 text-[13.5px] text-muted-foreground">{item.description}</p>}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {doc.url && (
        <div className="mt-7">
          <ActionLink href={doc.url}>Full menu & ordering</ActionLink>
        </div>
      )}
    </Shell>
  );
}

function ProductPage({ doc }: { doc: ProductDoc }) {
  return (
    <Shell>
      {doc.brand && (
        <p className="text-[12px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">{doc.brand}</p>
      )}
      <h1 className="mt-1 text-[26px] leading-tight font-semibold tracking-tight">{doc.name}</h1>
      {doc.price && <p className="mt-2 text-[20px] font-medium tabular-nums">{doc.price}</p>}
      {doc.description && (
        <p className="mt-4 text-[15px] leading-relaxed whitespace-pre-line text-foreground/85">{doc.description}</p>
      )}
      {doc.specs && doc.specs.length > 0 && (
        <dl className="mt-6 divide-y divide-border rounded-2xl border border-border">
          {doc.specs.map((s, i) => (
            <div key={i} className="flex justify-between gap-4 px-4 py-3 text-[14px]">
              <dt className="text-muted-foreground">{s.k}</dt>
              <dd className="text-right font-medium">{s.v}</dd>
            </div>
          ))}
        </dl>
      )}
      {doc.sku && <p className="mt-4 font-mono text-[12px] text-subtle-foreground">SKU {doc.sku}</p>}
      {doc.url && (
        <Button asChild size="lg" className="mt-6 w-full">
          <a href={doc.url} target="_blank" rel="noopener noreferrer nofollow">
            View product <ArrowUpRight />
          </a>
        </Button>
      )}
    </Shell>
  );
}

function parseEventDate(value: string, allDay?: boolean): Date | null {
  if (allDay) return parseLocalDateTime(value);
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function EventPage({ doc }: { doc: EventDoc }) {
  const start = parseEventDate(doc.start, doc.allDay);
  const end = doc.end ? parseEventDate(doc.end, doc.allDay) : null;
  const dateFmt = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const timeFmt = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
  const addToCalendar = () => {
    if (!start) return;
    const finish = end ?? (doc.allDay ? start : new Date(start.getTime() + 3600_000));
    const ics = buildIcsFile(
      {
        title: doc.title,
        start,
        end: finish,
        allDay: doc.allDay,
        location: [doc.venue, doc.address].filter(Boolean).join(", "),
        description: doc.description,
        url: doc.url,
      },
      `${slugify(doc.title)}-${start.getTime()}@qr.saisanith.in`,
    );
    downloadBlob(new Blob([ics], { type: "text/calendar;charset=utf-8" }), `${slugify(doc.title) || "event"}.ics`);
  };
  const where = [doc.venue, doc.address].filter(Boolean).join(", ");
  return (
    <Shell>
      {start && (
        <div className="mb-5 inline-flex flex-col items-center rounded-2xl border border-border px-4 py-2.5 shadow-soft">
          <span className="text-[11px] font-semibold tracking-[0.14em] text-danger uppercase">
            {new Intl.DateTimeFormat(undefined, { month: "short" }).format(start)}
          </span>
          <span className="text-[26px] leading-none font-semibold tabular-nums">{start.getDate()}</span>
        </div>
      )}
      <h1 className="text-[26px] leading-tight font-semibold tracking-tight">{doc.title}</h1>
      {start && (
        <p className="mt-2 text-[15px] text-muted-foreground">
          {dateFmt.format(start)}
          {!doc.allDay && ` · ${timeFmt.format(start)}${end ? ` – ${timeFmt.format(end)}` : ""}`}
          {doc.allDay && end && end.getTime() !== start.getTime() && ` – ${dateFmt.format(end)}`}
        </p>
      )}
      {where && (
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(where)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 flex items-start gap-2 text-[14.5px] hover:underline"
        >
          <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" /> {where}
        </a>
      )}
      {doc.description && (
        <p className="mt-5 text-[15px] leading-relaxed whitespace-pre-line text-foreground/85">{doc.description}</p>
      )}
      <div className="mt-6 grid gap-2.5">
        <Button size="lg" onClick={addToCalendar} disabled={!start}>
          <CalendarPlus /> Add to calendar
        </Button>
        {doc.url && <ActionLink href={doc.url}>Event website & tickets</ActionLink>}
      </div>
    </Shell>
  );
}

function AppPage({ doc }: { doc: AppDoc }) {
  // Hosted pages only render in the browser (their content is in the URL fragment).
  const platform = useMemo(() => {
    const ua = navigator.userAgent;
    return /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
      ? "ios"
      : /Android/i.test(ua)
        ? "android"
        : "other";
  }, []);
  useEffect(() => {
    const target = platform === "ios" ? doc.ios : platform === "android" ? doc.android : undefined;
    if (target) {
      const t = setTimeout(() => window.location.assign(target), 900);
      return () => clearTimeout(t);
    }
  }, [doc, platform]);
  return (
    <Shell>
      <div className="mb-6 text-center">
        <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-[18px] bg-foreground text-white shadow-card">
          <Smartphone className="size-7" />
        </div>
        <h1 className="text-[24px] font-semibold tracking-tight">{doc.name}</h1>
        {doc.tagline && <p className="mt-1.5 text-[14.5px] text-muted-foreground">{doc.tagline}</p>}
        {platform !== "other" && (platform === "ios" ? doc.ios : doc.android) && (
          <p className="mt-3 text-[13px] text-muted-foreground">
            Opening the {platform === "ios" ? "App Store" : "Play Store"}…
          </p>
        )}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-2.5">
        {doc.ios && <ActionLink href={doc.ios}>Download on the App Store</ActionLink>}
        {doc.android && <ActionLink href={doc.android}>Get it on Google Play</ActionLink>}
        {doc.web && <ActionLink href={doc.web}>Visit website</ActionLink>}
      </div>
    </Shell>
  );
}

function Render({ doc }: { doc: HostedDocument }) {
  switch (doc.t) {
    case "links":
      return <LinksPage doc={doc} />;
    case "card":
      return <CardPage doc={doc} />;
    case "menu":
      return <MenuPage doc={doc} />;
    case "product":
      return <ProductPage doc={doc} />;
    case "event":
      return <EventPage doc={doc} />;
    case "app":
      return <AppPage doc={doc} />;
  }
}

function subscribeHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

export function HostedPage() {
  // null during prerender: the fragment only exists in the browser.
  const hash = useSyncExternalStore(
    subscribeHash,
    () => window.location.hash,
    () => null,
  );
  const state = useMemo(() => {
    if (hash === null) return { status: "loading" as const };
    const result = decodeHostedDocument(hash);
    return result.ok ? { status: "ok" as const, doc: result.doc } : { status: "error" as const, error: result.error };
  }, [hash]);

  useEffect(() => {
    if (state.status !== "ok") return;
    const title = "title" in state.doc ? state.doc.title : state.doc.name;
    document.title = `${title} · QR Studio`;
  }, [state]);

  if (state.status === "loading") {
    return (
      <Shell>
        <div className="grid gap-3" aria-busy="true" aria-label="Loading">
          <div className="h-6 w-1/2 animate-pulse rounded bg-surface-muted" />
          <div className="h-4 w-3/4 animate-pulse rounded bg-surface-muted" />
          <div className="mt-3 h-12 animate-pulse rounded-2xl bg-surface-muted" />
          <div className="h-12 animate-pulse rounded-2xl bg-surface-muted" />
        </div>
      </Shell>
    );
  }
  if (state.status === "error") {
    return (
      <Shell>
        <h1 className="text-[20px] font-semibold tracking-tight">This page can&apos;t be shown</h1>
        <p className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">
          {state.error} If you scanned a printed code, it may have been damaged or only partly copied.
        </p>
        <Button asChild className="mt-5">
          <Link href="/">Create your own QR code</Link>
        </Button>
      </Shell>
    );
  }
  return <Render doc={state.doc} />;
}
