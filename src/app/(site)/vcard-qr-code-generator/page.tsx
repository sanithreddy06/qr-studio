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

const PAGE = TOOL_PAGES.vcard;

export const metadata = pageMetadata({
  title: "Free vCard QR Code Generator for Business Cards",
  description:
    "Create a free vCard QR code that saves your name, phone, email, company and address straight to a phone's contacts. Ideal for business cards. No sign-up, works offline.",
  path: PAGE.path,
});

export default function Page() {
  return (
    <>
      <Studio
        initialTypeId="vcard"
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
            vCard QR code generator. <span className="text-muted-foreground">Save a contact in one scan.</span>
          </>
        }
        intro="Fill in your details and get a QR code that adds you to someone's contacts, with your name, number, email and company already filled in. Free, private, and no account needed."
      />

      <ContentColumn>
        <ContentSection title="How to create a vCard QR code" id="how-to">
          <Steps
            steps={[
              <>
                Enter a <strong>name or a company</strong>. Everything else is optional: mobile and work phone, email,
                website, job title, address and a short note.
              </>,
              <>
                Only add what you want people to save. Each extra field makes the code denser, so a card with a name,
                phone and email scans more easily from a small print than one with a full address and note.
              </>,
              <>
                Style the code to match your card, then check the scan badge under the preview.
              </>,
              <>
                Download an <strong>SVG</strong> or <strong>PDF</strong> for your printer or designer, or a{" "}
                <strong>PNG</strong> for an email signature or presentation.
              </>,
            ]}
          />
          <p>
            <ToolAnchorLink>Go to the vCard QR generator above</ToolAnchorLink>.
          </p>
        </ContentSection>

        <ContentSection title="What happens when someone scans it" id="scan">
          <p>
            The code contains a standard vCard (version 3.0), the same contact format used by phone address books
            and email apps. When it&apos;s scanned, the phone shows a contact preview with your details and an
            &ldquo;Add to contacts&rdquo; or &ldquo;Create contact&rdquo; button. Nothing needs to load from the
            internet, so it works at a conference with no signal.
          </p>
          <p>
            Phone numbers are cleaned to digits with an optional leading <code className="font-mono">+</code>, and
            characters such as commas and semicolons in your company name or address are escaped so they don&apos;t
            break the card. Include your country code (for example +91 or +1) so the number works for people abroad.
          </p>
        </ContentSection>

        <ContentSection title="vCard QR code or a link to a profile page?" id="vcard-vs-link">
          <p>
            A vCard QR code is the quickest way to get into someone&apos;s phone book, but its details are fixed once
            printed. If you&apos;d rather share a page with your photo, social profiles and links that you can keep
            up to date, two other options in QR Studio work well:
          </p>
          <Bullets
            items={[
              <>
                The <strong>Email signature</strong> type (a digital business card) and the <strong>Multiple links</strong>{" "}
                type open a clean hosted page from the code. Their content is stored inside the QR link itself, so there&apos;s still no account.
              </>,
              <>
                A <InlineLink href="/dynamic">dynamic QR code</InlineLink> pointing to your website or LinkedIn lets
                you change the destination after the cards are printed.
              </>,
            ]}
          />
          <p>
            The guide on{" "}
            <InlineLink href={GUIDE_PAGES.businessCard.path}>creating a QR code for a business card</InlineLink> walks
            through choosing between them, print sizes and layout.
          </p>
        </ContentSection>

        <FaqList
          faqs={[
            {
              q: "Do vCard QR codes work on iPhone and Android?",
              a: "Yes. The built-in camera on current iPhones and Android phones recognises vCard QR codes and offers to save the contact. No app is needed.",
            },
            {
              q: "Can I update my vCard QR code after printing?",
              a: "No. A vCard QR code holds the contact details themselves, so changing them means generating and printing a new code. If your details change often, use a dynamic QR code that points to a page you control.",
            },
            {
              q: "How small can I print a vCard QR code on a business card?",
              a: "With a name, phone number and email, around 2 cm (0.8 in) wide usually scans well. Add more fields and you should print it larger. Always test a printed proof with a couple of phones.",
            },
            {
              q: "Are my contact details stored by QR Studio?",
              a: "No. The code is generated in your browser and nothing is uploaded. Saved codes go to this browser's History only.",
            },
            {
              q: "What's the difference between vCard and MeCard?",
              a: "Both are contact formats. vCard is the more widely supported standard and carries more fields, such as job title, work phone and full address, which is why QR Studio uses vCard 3.0.",
            },
          ]}
        />

        <LinkGrid title="Related QR code tools" id="related" links={toolLinks(["url", "wifi", "upi", "bulk"])} />
        <LinkGrid title="Guides" id="guides" links={guideLinks(["businessCard", "custom"])} />
      </ContentColumn>
    </>
  );
}
