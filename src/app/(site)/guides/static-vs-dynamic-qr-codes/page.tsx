import { Bullets, ContentSection, InlineLink } from "@/components/seo/content";
import { GuideLayout, guideMetadata } from "@/components/seo/guide-layout";
import { TOOL_PAGES } from "@/lib/site-pages";

const description =
  "Every QR code is either static or dynamic. The difference decides whether you can change it after printing, whether you can count scans, and whether it depends on a service staying online. Here's how to choose.";

export const metadata = guideMetadata("staticVsDynamic", {
  title: "Static vs Dynamic QR Codes: Which Should You Use?",
  description:
    "Static QR codes store content directly; dynamic QR codes redirect through a short link you can edit. Compare editing, scan counts, reliability and privacy, and pick the right one.",
});

const ROWS: [string, string, string][] = [
  ["What's in the code", "The content itself (link, Wi-Fi login, contact, text…)", "A short link that forwards to your destination"],
  ["Change it after printing", "No, make a new code", "Yes, change the destination any time"],
  ["Scan counts", "No", "Yes, a simple total and last-scan time"],
  ["Pause or delete", "No", "Yes"],
  ["Works offline", "Yes, for Wi-Fi, contacts, text and similar", "No, the phone must reach the short link"],
  ["Depends on a service", "No, it works forever", "Yes, the redirect service must stay online"],
  ["Content types", "All 30+ types", "Web links (URLs)"],
  ["Pattern density", "Grows with the content", "Always short, so the code stays simple"],
];

export default function Page() {
  return (
    <GuideLayout
      guide="staticVsDynamic"
      description={description}
      cta={{ href: "/dynamic", label: "Create a dynamic QR code" }}
      related={["custom", "businessCard", "wifi"]}
    >
      <ContentSection title="The short answer" id="short-answer">
        <p>
          Use a <strong>static</strong> QR code when the content won&apos;t change: your Wi-Fi details, a contact
          card, a UPI ID, or a link you&apos;re sure about. Use a <strong>dynamic</strong> QR code when you&apos;re
          printing something that will be around for a while and the link might change, or when you want to know how
          often it&apos;s scanned.
        </p>
      </ContentSection>

      <ContentSection title="Side by side" id="comparison">
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
          <table className="w-full min-w-[520px] text-left text-[14px]">
            <thead className="border-b border-border bg-surface-muted/60 text-[13px] text-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  &nbsp;
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Static
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Dynamic
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {ROWS.map(([label, s, d]) => (
                <tr key={label}>
                  <th scope="row" className="px-4 py-3 font-medium text-foreground">
                    {label}
                  </th>
                  <td className="px-4 py-3">{s}</td>
                  <td className="px-4 py-3">{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ContentSection>

      <ContentSection title="How a static QR code works" id="static">
        <p>
          A static code is the content, encoded as black and white squares. A URL code contains the URL; a Wi-Fi code
          contains the network name and password. Scanning it needs nothing but the phone&apos;s camera.
        </p>
        <p>
          That makes static codes the most reliable choice: they never expire, they have no scan limits, and no
          company can switch them off. It also means they can&apos;t be edited. If a link in a static code breaks, the
          only fix is a new code. The more content you put in, the denser the pattern, so long links and full contact
          cards need to be printed larger.
        </p>
        <p>
          Everything made in the <InlineLink href="/">QR Studio generator</InlineLink> is static and built in your
          browser, so the content never passes through a server.
        </p>
      </ContentSection>

      <ContentSection title="How a dynamic QR code works" id="dynamic">
        <p>
          A dynamic code contains a short link, such as{" "}
          <code className="font-mono text-[13.5px]">qr.saisanith.in/r/abc123</code>. When it&apos;s scanned, the
          phone opens that link and the server forwards it to the destination you set. Because the printed code only
          holds the short link, you can change the destination later and the code keeps working.
        </p>
        <p>The redirect step is also what makes the extras possible:</p>
        <Bullets
          items={[
            "Change the destination after the code is printed, for example to a new menu, a seasonal offer or a moved page.",
            "Pause the code temporarily, then resume it.",
            "See how many times it has been scanned and when it was last scanned.",
            "Keep a simple, easy-to-scan pattern, however long the destination URL is.",
          ]}
        />
        <p>
          The trade-off is dependence: a dynamic code only works while its redirect service is online and the code
          hasn&apos;t been deleted. Many commercial generators also put dynamic codes behind a subscription and stop
          redirecting when you stop paying, so check the terms before printing thousands.
        </p>
      </ContentSection>

      <ContentSection title="Dynamic QR codes in QR Studio" id="qr-studio">
        <p>
          <InlineLink href="/dynamic">Dynamic codes in QR Studio</InlineLink> are free and need no account. When you
          create one, your browser receives a secret management key; the server keeps only a one-way hash of it. You
          can copy a private management link to manage the code from another device.
        </p>
        <p>
          Scan counts are deliberately minimal: a total and the time of the last scan. No IP addresses, locations,
          devices or cookies are recorded about the people who scan.
        </p>
      </ContentSection>

      <ContentSection title="Which should you choose?" id="choose">
        <Bullets
          items={[
            <>
              <strong>Wi-Fi, contact cards, UPI payments, plain text:</strong> static. These are read by the phone
              directly and work without internet. Try the{" "}
              <InlineLink href={TOOL_PAGES.wifi.path}>WiFi</InlineLink>,{" "}
              <InlineLink href={TOOL_PAGES.vcard.path}>vCard</InlineLink> or{" "}
              <InlineLink href={TOOL_PAGES.upi.path}>UPI</InlineLink> generators.
            </>,
            <>
              <strong>Links on packaging, posters, menus and signs:</strong> dynamic, so a moved page or a new campaign
              doesn&apos;t mean reprinting.
            </>,
            <>
              <strong>Links in a one-off document, slide or email:</strong> static is simpler. Use the{" "}
              <InlineLink href={TOOL_PAGES.url.path}>URL QR code generator</InlineLink>.
            </>,
            <>
              <strong>Hundreds of codes at once:</strong> static, with the{" "}
              <InlineLink href={TOOL_PAGES.bulk.path}>bulk generator</InlineLink>.
            </>,
          ]}
        />
      </ContentSection>
    </GuideLayout>
  );
}
