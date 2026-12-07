import { Studio } from "@/components/studio/studio";
import {
  Breadcrumbs,
  Bullets,
  ContentColumn,
  ContentSection,
  FaqList,
  InlineLink,
  LinkGrid,
  Steps,
  ToolAnchorLink,
} from "@/components/seo/content";
import { pageMetadata } from "@/lib/seo";
import { GUIDE_PAGES, TOOL_PAGES, guideLinks, toolLinks } from "@/lib/site-pages";

const PAGE = TOOL_PAGES.url;

export const metadata = pageMetadata({
  title: "Free URL QR Code Generator: Link to QR Code",
  description:
    "Turn any website link into a free QR code with your colours and logo. Download PNG, SVG or PDF, or make it dynamic to change the link after printing. No sign-up.",
  path: PAGE.path,
});

export default function Page() {
  return (
    <>
      <Studio
        initialTypeId="url"
        eyebrow={
          <Breadcrumbs
            className="mb-4"
            crumbs={[
              { name: "Home", path: "/" },
              { name: PAGE.name, path: PAGE.path },
            ]}
          />
        }
        heading={
          <>
            URL QR code generator. <span className="text-muted-foreground">Any link, one scan.</span>
          </>
        }
        intro="Paste a web address and get a QR code that opens it on any phone. Style it to match your brand, check that it scans, and download it free, without an account."
      />

      <ContentColumn>
        <ContentSection title="How to create a QR code for a link" id="how-to">
          <Steps
            steps={[
              <>
                Paste the <strong>full web address</strong>, such as your homepage, a product page, a form or a
                document link. If you leave out <code className="font-mono text-[13.5px]">https://</code>, it is added
                for you.
              </>,
              <>
                Watch the preview update. The badge under it shows whether the code decodes back to your exact link.
              </>,
              <>
                Customise the colours, dot pattern and corners, add your logo, or put a &ldquo;Scan me&rdquo; frame
                around it.
              </>,
              <>
                Download it as a <strong>PNG</strong> (for websites, slides and social posts), <strong>SVG</strong>{" "}
                (for designers and large prints) or <strong>PDF</strong> (ready to print on A4 or US Letter).
              </>,
            ]}
          />
          <p>
            <ToolAnchorLink>Go to the URL QR generator above</ToolAnchorLink>.
          </p>
        </ContentSection>

        <ContentSection title="Static or dynamic: which link QR code do you need?" id="static-dynamic">
          <p>
            The generator above makes a <strong>static</strong> QR code: your link is written into the code itself. It
            opens directly, with no redirect, works forever and doesn&apos;t depend on QR Studio staying online. The
            trade-off is that the link can&apos;t be changed once the code is printed.
          </p>
          <p>
            If you&apos;re printing packaging, posters or signs and the destination might change, make a{" "}
            <InlineLink href="/dynamic">dynamic QR code</InlineLink> instead. It points to a short QR Studio link
            that you can redirect later, and it shows a simple scan count. It&apos;s also free and needs no account.
            The guide on <InlineLink href={GUIDE_PAGES.staticVsDynamic.path}>static vs dynamic QR codes</InlineLink>{" "}
            explains the difference in detail.
          </p>
        </ContentSection>

        <ContentSection title="Getting the most from a link QR code" id="tips">
          <Bullets
            items={[
              <>
                <strong>Shorter links make simpler codes.</strong> A long URL with tracking parameters produces a
                denser pattern that needs to be printed larger. Remove parameters you don&apos;t need.
              </>,
              <>
                <strong>Link to a mobile-friendly page.</strong> Almost everyone scanning is on a phone, so check that
                the destination loads quickly and reads well on a small screen.
              </>,
              <>
                <strong>Tell people what they&apos;ll get.</strong> A short label such as &ldquo;Scan for the
                menu&rdquo; or &ldquo;Scan to book&rdquo; next to the code gets more scans than a bare code.
              </>,
              <>
                <strong>Use UTM parameters if you want analytics.</strong> Tags like{" "}
                <code className="font-mono text-[13.5px]">?utm_source=poster</code> let your own analytics tool
                count visits from the code.
              </>,
              <>
                <strong>Test before printing.</strong> Scan the downloaded file, then scan a test print at its real
                size.
              </>,
            ]}
          />
        </ContentSection>

        <FaqList
          faqs={[
            {
              q: "Is this URL QR code generator really free?",
              a: "Yes. There's no sign-up, no watermark, no scan limit and no expiry on static codes. QR Studio is a free personal project with no ads.",
            },
            {
              q: "Will my QR code stop working?",
              a: "A static URL QR code contains the link itself, so it keeps working for as long as the website it points to is online. It doesn't go through QR Studio at all.",
            },
            {
              q: "Can I change the link after printing?",
              a: (
                <>
                  Not with a static code. Create a <InlineLink href="/dynamic">dynamic QR code</InlineLink> if you
                  need to change the destination later.
                </>
              ),
            },
            {
              q: "Can I add my logo to a link QR code?",
              a: "Yes. Upload a logo in the Customise step. QR Studio raises the error correction level automatically so the code can still be read with part of it covered, and the scan check tells you if the logo is too large.",
            },
            {
              q: "Which file format should I download?",
              a: "PNG for screens and documents, SVG when a designer or print shop needs a vector file that scales without blurring, and PDF for printing directly from your computer.",
            },
          ]}
        />

        <LinkGrid title="Related QR code tools" id="related" links={toolLinks(["wifi", "vcard", "upi", "bulk"])} />
        <LinkGrid title="Guides" id="guides" links={guideLinks(["custom", "staticVsDynamic"])} />
      </ContentColumn>
    </>
  );
}
