import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { MessagePage } from "@/components/layout/message-page";
import { isDynamicConfigured } from "@/lib/server/env";
import { STATS_TIME_ZONE, statsKeyMatches, usageSummary, type UsageSummary } from "@/lib/server/usage";

// Owner-only: never indexed, never linked, never in the sitemap. The static
// shell says nothing about what the page is; everything is behind the key.
export const metadata: Metadata = { title: { absolute: "QR Studio" }, robots: { index: false, follow: false } };

const nf = new Intl.NumberFormat("en-IN");

function formatDay(day: string, opts: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", ...opts }).format(new Date(`${day}T00:00:00Z`));
}

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <p className="text-[13px] text-muted-foreground">{label}</p>
      <p className="mt-1 text-[26px] font-semibold tracking-[-0.02em] tabular-nums">{nf.format(value)}</p>
    </div>
  );
}

function Breakdown({ title, rows }: { title: string; rows: { key: string; label: string; count: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <section className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <h2 className="text-[15px] font-semibold">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-3 text-[14px] text-muted-foreground">Nothing yet.</p>
      ) : (
        <ul className="mt-3 grid gap-2.5">
          {rows.map((r) => (
            <li key={r.key} className="grid gap-1">
              <div className="flex items-baseline justify-between gap-3 text-[14px]">
                <span className="min-w-0 truncate">{r.label}</span>
                <span className="tabular-nums text-muted-foreground">{nf.format(r.count)}</span>
              </div>
              <div className="h-1.5 rounded-full bg-surface-muted">
                <div className="h-full rounded-full bg-foreground/70" style={{ width: `${(r.count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Daily({ daily }: { daily: UsageSummary["daily"] }) {
  const max = Math.max(1, ...daily.map((d) => d.count));
  return (
    <section className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <h2 className="text-[15px] font-semibold">Last 30 days</h2>
      <div className="mt-4 flex h-32 items-end gap-[3px]" role="img" aria-label="Codes generated per day">
        {daily.map((d) => (
          <div
            key={d.day}
            title={`${formatDay(d.day, { day: "numeric", month: "short" })}: ${nf.format(d.count)}`}
            className="flex-1 rounded-t-[3px] bg-foreground/70"
            style={{ height: d.count ? `${Math.max(3, (d.count / max) * 100)}%` : "1px", opacity: d.count ? 1 : 0.25 }}
          />
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[12px] text-muted-foreground">
        <span>{formatDay(daily[0].day, { day: "numeric", month: "short" })}</span>
        <span>Today</span>
      </div>
    </section>
  );
}

async function Content({ searchParams }: { searchParams: Promise<{ key?: string | string[] }> }) {
  await connection();
  const { key } = await searchParams;
  if (!statsKeyMatches(key)) {
    // Looks exactly like any other missing page.
    return (
      <MessagePage eyebrow="404" title="Page not found">
        <p>The page you&apos;re looking for doesn&apos;t exist or has moved.</p>
      </MessagePage>
    );
  }

  if (!isDynamicConfigured()) {
    return (
      <p className="mt-6 text-[15px] text-muted-foreground">The database isn&apos;t configured on this deployment.</p>
    );
  }

  let stats: UsageSummary;
  try {
    stats = await usageSummary();
  } catch {
    return (
      <p className="mt-6 text-[15px] text-muted-foreground">Couldn&apos;t reach the database. Refresh in a moment.</p>
    );
  }

  return (
    <Shell>
      <p className="mt-2 text-[15px] text-muted-foreground">
        {stats.since
          ? `Counting since ${formatDay(stats.since, { day: "numeric", month: "long", year: "numeric" })}. Days are in India time.`
          : "No codes counted yet. Download one on the home page, then refresh."}
      </p>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="All time" value={stats.total} />
        <Tile label="Today" value={stats.today} />
        <Tile label="Last 7 days" value={stats.last7} />
        <Tile label="Last 30 days" value={stats.last30} />
      </div>
      <div className="mt-3 grid gap-3">
        <Daily daily={stats.daily} />
        <div className="grid gap-3 md:grid-cols-2">
          <Breakdown title="How" rows={stats.byEvent.map((r) => ({ key: r.event, label: r.label, count: r.count }))} />
          <Breakdown
            title="Top QR types"
            rows={stats.byType.map((r) => ({ key: r.type, label: r.label, count: r.count }))}
          />
        </div>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="font-mono text-[12px] tracking-wide text-muted-foreground">Private · {STATS_TIME_ZONE}</p>
      <h1 className="mt-2 text-[28px] leading-tight font-semibold tracking-[-0.02em]">QR codes generated</h1>
      {children}
    </div>
  );
}

export default function StatsPage({ searchParams }: PageProps<"/stats">) {
  return (
    <Suspense fallback={<div className="min-h-[50vh]" />}>
      <Content searchParams={searchParams as Promise<{ key?: string | string[] }>} />
    </Suspense>
  );
}
