import { Bullets, ContentSection, InlineLink, Steps } from "@/components/seo/content";
import { GuideLayout, guideMetadata } from "@/components/seo/guide-layout";
import { GUIDE_PAGES, TOOL_PAGES } from "@/lib/site-pages";

const description =
  "A QR code on a business card saves people from typing your details. The right kind depends on what you want them to do next: save your number, visit your profile, or see a page you keep up to date. Here's how to choose and get it printed right.";

export const metadata = guideMetadata("businessCard", {
  title: "How to Create a QR Code for a Business Card",
  description:
    "Add a QR code to your business card: choose a vCard, a link or a digital card, keep it small enough to fit but large enough to scan, and test the print. Free, no sign-up.",
});

export default function Page() {
  return (
    <GuideLayout
      guide="businessCard"
      description={description}
      cta={{ href: TOOL_PAGES.vcard.path, label: "Open the vCard QR generator" }}
      related={["custom", "staticVsDynamic", "wifi"]}
    >
      <ContentSection title="Step 1: choose what the code should do" id="choose">
        <p>There are three good options, each available free in QR Studio:</p>
        <Bullets
          items={[
            <>
              <strong>Save your contact (vCard).</strong> Scanning shows a contact preview with your name, phone, email,
              company and website, and one tap saves it. It works without internet, which is handy at conferences.
              The details are fixed once printed. Use the{" "}
              <InlineLink href={TOOL_PAGES.vcard.path}>vCard QR code generator</InlineLink>.
            </>,
            <>
              <strong>Open a link.</strong> Your website, portfolio, LinkedIn or a booking page. Simple and familiar.
              Use the <InlineLink href={TOOL_PAGES.url.path}>URL QR code generator</InlineLink>, or a{" "}
              <InlineLink href="/dynamic">dynamic QR code</InlineLink> if the link might change.
            </>,
            <>
              <strong>Open a digital business card page.</strong> The Email signature and Multiple links types in the{" "}
              <InlineLink href="/">studio</InlineLink> open a clean page with your name, role and links. The page&apos;s
              content is stored inside the QR link itself, so it needs no account and nothing is kept on a server.
            </>,
          ]}
        />
        <p>
          If you aren&apos;t sure, a vCard is the best default for networking: the goal of a business card is to get
          into someone&apos;s contacts, and a vCard does that in one step.
        </p>
      </ContentSection>

      <ContentSection title="Step 2: keep the content lean" id="content">
        <p>
          A business card has room for a code about 2 to 2.5 cm (0.8 to 1 in) wide. The more data in the code, the
          smaller each square becomes at that size, and the harder it is to scan. For a vCard:
        </p>
        <Bullets
          items={[
            "Include your name, mobile number, email, and company or job title.",
            "Add your website if it matters; skip the postal address and notes unless people really need them.",
            "Write phone numbers with the country code (for example +91 or +44), so they work from abroad.",
          ]}
        />
        <p>
          For a link, use the shortest URL you can, or a dynamic code, which always contains a short link no matter
          where it points.
        </p>
      </ContentSection>

      <ContentSection title="Step 3: create and style the code" id="create">
        <Steps
          steps={[
            <>
              Open the <InlineLink href={TOOL_PAGES.vcard.path}>vCard QR generator</InlineLink> (or the type you chose)
              and enter your details.
            </>,
            <>
              Match your card&apos;s colours: a dark brand colour for the code on a light card works well. Keep strong
              contrast and avoid light-on-dark unless you test it carefully.
            </>,
            <>
              Keep any logo small. On a code this size, a logo covers a bigger share of the pattern; QR Studio raises
              error correction automatically, and the scan check will tell you if it&apos;s too much.
            </>,
            <>
              Download an <strong>SVG</strong> for your designer or print shop. It&apos;s a vector file, so it stays
              perfectly sharp at the printed size. Choose PDF if you&apos;re printing yourself.
            </>,
          ]}
        />
        <p>
          The guide to <InlineLink href={GUIDE_PAGES.custom.path}>creating a custom QR code</InlineLink> goes deeper
          into what you can safely change.
        </p>
      </ContentSection>

      <ContentSection title="Step 4: lay it out and test the proof" id="print">
        <Bullets
          items={[
            "Leave a clear margin around the code, at least the width of two of its small squares, free of text and borders.",
            "Put a few words next to it, such as “Scan to save my contact”, so people know what they'll get.",
            "Avoid placing the code over a fold, a foil finish or a textured area.",
            "Before ordering hundreds, print one at real size and scan it with an iPhone and an Android phone, in normal indoor light.",
          ]}
        />
      </ContentSection>

      <ContentSection title="Making cards for a whole team" id="team">
        <p>
          Put everyone&apos;s details in a spreadsheet, one row per person, and use the{" "}
          <InlineLink href={TOOL_PAGES.bulk.path}>bulk QR code generator</InlineLink> with the Contact card type. You
          get a vCard code for each person in the same design, named after each row, as SVG or PNG files or as a
          printable PDF sheet.
        </p>
      </ContentSection>
    </GuideLayout>
  );
}
