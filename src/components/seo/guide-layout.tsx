import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Breadcrumbs, JsonLd, LinkGrid } from "@/components/seo/content";
import { AUTHOR, SITE_NAME, absoluteUrl, pageMetadata } from "@/lib/seo";
import { GUIDES_INDEX, GUIDE_PAGES, guideLinks, type GuideKey } from "@/lib/site-pages";
import { SITE_URL } from "@/lib/utils";

export function guideMetadata(key: GuideKey, opts: { title: string; description: string }) {
  const g = GUIDE_PAGES[key];
  return pageMetadata({
    ...opts,
    path: g.path,
    type: "article",
    publishedTime: g.published,
    modifiedTime: g.updated,
  });
}

function formatDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function GuideLayout({
  guide,
  description,
  cta,
  related,
  children,
}: {
  guide: GuideKey;
  /** Lead paragraph, also used in structured data. */
  description: string;
  cta: { href: string; label: string };
  related: GuideKey[];
  children: React.ReactNode;
}) {
  const g = GUIDE_PAGES[guide];
  const article = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: g.name,
    description,
    datePublished: g.published,
    dateModified: g.updated,
    mainEntityOfPage: absoluteUrl(g.path),
    url: absoluteUrl(g.path),
    image: `${SITE_URL}/opengraph-image.png`,
    inLanguage: "en",
    author: { "@type": "Person", name: AUTHOR.name, url: AUTHOR.url },
    publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/brand/icon-512.png` },
  };

  return (
    <article className="mx-auto max-w-3xl px-4 pt-8 pb-20 sm:px-6 sm:pt-12">
      <Breadcrumbs
        className="mb-5"
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Guides", path: GUIDES_INDEX.path },
          { name: g.name, path: g.path },
        ]}
      />
      <header className="mb-10">
        <h1 className="text-[30px] leading-[1.15] font-semibold tracking-[-0.025em] text-balance sm:text-[38px]">
          {g.name}
        </h1>
        <p className="mt-3 text-[16px] leading-relaxed text-muted-foreground text-pretty">{description}</p>
        <p className="mt-4 text-[12.5px] text-subtle-foreground">
          By {AUTHOR.name} · Updated <time dateTime={g.updated}>{formatDate(g.updated)}</time>
        </p>
        <Button asChild className="mt-6">
          <Link href={cta.href}>
            {cta.label} <ArrowRight />
          </Link>
        </Button>
      </header>

      <div className="grid gap-10">{children}</div>

      <div className="mt-12 rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6">
        <p className="text-[16px] font-semibold tracking-[-0.01em]">Ready to make yours?</p>
        <p className="mt-1 text-[14px] text-muted-foreground">
          Free, no sign-up, and generated privately in your browser.
        </p>
        <Button asChild className="mt-4 h-auto min-h-9 max-w-full py-2 text-left whitespace-normal">
          <Link href={cta.href}>
            {cta.label} <ArrowRight />
          </Link>
        </Button>
      </div>

      <div className="mt-12">
        <LinkGrid title="More guides" id="more-guides" links={guideLinks(related)} />
      </div>
      <JsonLd data={article} />
    </article>
  );
}
