import { ContentColumn, ContentSection, FaqList, InlineLink, LinkGrid } from "@/components/seo/content";
import { GUIDES_INDEX, GUIDE_PAGES, TOOL_PAGES, guideLinks, toolLinks } from "@/lib/site-pages";

const FEATURES: { title: string; body: React.ReactNode }[] = [
  {
    title: "Free, with no sign-up",
    body: "Static QR codes need no account, have no watermark, no scan limit and never expire. There are no ads.",
  },
  {
    title: "30+ QR code types",
    body: (
      <>
        <InlineLink href={TOOL_PAGES.url.path}>Website links</InlineLink>,{" "}
        <InlineLink href={TOOL_PAGES.wifi.path}>Wi-Fi</InlineLink>,{" "}
        <InlineLink href={TOOL_PAGES.vcard.path}>contact cards</InlineLink>,{" "}
        <InlineLink href={TOOL_PAGES.upi.path}>UPI payments</InlineLink>, WhatsApp, email, SMS, maps, calendar events,
        social profiles, menus and more.
      </>
    ),
  },
  {
    title: "Design it your way",
    body: "Colours and gradients, dot and corner styles, your logo in the centre, frames with a call to action, and ready-made templates.",
  },
  {
    title: "Checked before you download",
    body: "Every design is decoded with a real QR reader as you edit, so you know a styled code still scans.",
  },
  {
    title: "PNG, SVG and PDF downloads",
    body: "High-resolution PNG up to poster size, vector SVG for designers and print shops, and print-ready PDF on A4 or US Letter.",
  },
  {
    title: "Bulk and dynamic codes",
    body: (
      <>
        Make up to 1,000 codes from a CSV with the{" "}
        <InlineLink href={TOOL_PAGES.bulk.path}>bulk generator</InlineLink>, or create a{" "}
        <InlineLink href="/dynamic">dynamic QR code</InlineLink> whose link you can change after printing.
      </>
    ),
  },
];

/** Server-rendered, crawlable explanation of what the studio above does. */
export function HomeContent() {
  return (
    <ContentColumn className="max-w-6xl">
      <ContentSection title="Everything you need in a free QR code generator" id="features">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <li key={f.title} className="rounded-2xl border border-border bg-surface p-4 shadow-card sm:p-5">
              <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">{f.title}</h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-muted-foreground">{f.body}</p>
            </li>
          ))}
        </ul>
      </ContentSection>

      <div className="grid gap-12 lg:grid-cols-2">
        <ContentSection title="Static and dynamic QR codes" id="static-dynamic">
          <p>
            A <strong>static QR code</strong> stores its content, such as a link, Wi-Fi login or contact card, directly
            in the pattern. It works offline, forever, and never depends on QR Studio. Everything you make in the
            studio above is static, and it&apos;s generated entirely in your browser.
          </p>
          <p>
            A <strong>dynamic QR code</strong> points to a short QR Studio link that forwards to your destination. You
            can change the destination or pause the code after printing and see how often it&apos;s scanned. Dynamic
            codes are free too, and need no account.{" "}
            <InlineLink href={GUIDE_PAGES.staticVsDynamic.path}>Which one should you use?</InlineLink>
          </p>
        </ContentSection>

        <ContentSection title="Private by design" id="privacy">
          <p>
            Static QR codes are generated and verified in your browser. What you type, the logos you upload and the
            files you download are never sent to a server. History and saved designs stay on your device.
          </p>
          <p>
            Dynamic codes store only their destination, an optional title and a scan count, with no personal data
            about the people who scan them. Read the <InlineLink href="/privacy">privacy details</InlineLink>.
          </p>
        </ContentSection>
      </div>

      <LinkGrid title="Popular QR code generators" id="generators" links={toolLinks(["url", "wifi", "vcard", "upi", "bulk"]).concat([
        { href: "/dynamic", title: "Dynamic QR code generator", description: "Change where a printed code goes, any time, and see scan counts." },
      ])} />

      <div className="grid gap-12">
        <LinkGrid
          title="QR code guides"
          id="guides"
          links={guideLinks(["custom", "staticVsDynamic", "wifi", "upi", "businessCard"]).concat([
            { href: GUIDES_INDEX.path, title: "All guides", description: GUIDES_INDEX.blurb },
          ])}
        />
      </div>

      <div className="max-w-3xl">
        <FaqList
          faqs={[
            {
              q: "Is QR Studio really free?",
              a: "Yes. Creating, customising and downloading QR codes is free, with no sign-up, watermark or scan limit, and no ads. Dynamic QR codes are free too.",
            },
            {
              q: "Do the QR codes expire?",
              a: "Static QR codes never expire because their content is stored in the code itself. A dynamic QR code keeps working for as long as it isn't paused or deleted by its owner.",
            },
            {
              q: "How do I make a QR code with a logo?",
              a: (
                <>
                  Choose a type, fill in the details, then upload your logo in the Customise step. Error correction is
                  raised automatically so the code stays readable, and the scan check confirms it. The{" "}
                  <InlineLink href={GUIDE_PAGES.custom.path}>custom QR code guide</InlineLink> covers colours, logos
                  and frames in detail.
                </>
              ),
            },
            {
              q: "Which download format should I choose?",
              a: "PNG for websites, documents and messages; SVG for designers and large prints, because it stays sharp at any size; PDF to print directly on A4 or US Letter paper.",
            },
            {
              q: "Can I use the QR codes commercially?",
              a: "Yes. The codes you generate are yours to use on packaging, menus, business cards, signs and ads.",
            },
          ]}
        />
      </div>
    </ContentColumn>
  );
}
