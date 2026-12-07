import { BulkStudio } from "@/components/bulk/bulk-studio";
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
import { TOOL_PAGES, guideLinks, toolLinks } from "@/lib/site-pages";

const PAGE = TOOL_PAGES.bulk;

export const metadata = pageMetadata({
  title: "Free Bulk QR Code Generator from CSV",
  description:
    "Generate up to 1,000 QR codes at once from a CSV: links, Wi-Fi, vCards, UPI and more. Download a ZIP of PNG or SVG files, or a printable PDF sheet. Free, no sign-up.",
  path: PAGE.path,
});

const code = (s: string) => <code className="font-mono text-[13.5px]">{s}</code>;

export default function Page() {
  return (
    <>
      <BulkStudio
        eyebrow={
          <Breadcrumbs
            className="mb-4"
            crumbs={[
              { name: "Home", path: "/" },
              { name: PAGE.name, path: PAGE.path },
            ]}
          />
        }
      />

      <ContentColumn>
        <ContentSection title="How to generate QR codes in bulk" id="how-to">
          <Steps
            steps={[
              <>
                <strong>Choose a QR type</strong>, such as Website, Wi-Fi, Contact card or UPI payment, and download the
                CSV template. It has one column per field plus an optional {code("filename")} column, and an example
                row to copy.
              </>,
              <>
                <strong>Fill in one row per QR code</strong> in Excel, Google Sheets or Numbers, then export it as CSV.
                You can also paste CSV text straight into the page.
              </>,
              <>
                <strong>Upload the file.</strong> Columns are matched to fields automatically, and you can change the
                mapping. Every row is validated with the same rules as the single generator, and rows with problems
                are listed so you can fix them.
              </>,
              <>
                <strong>Pick a design</strong>: the one you last used in the studio, a saved preset, or one of the
                built-in templates. A preview of the first code shows how they&apos;ll look.
              </>,
              <>
                <strong>Download</strong> a ZIP of PNG (512, 1024 or 2048 px) or SVG files, or a PDF sheet on A4 or US
                Letter with 2 to 6 codes per row, optional labels and cut guides.
              </>,
            ]}
          />
          <p>
            <ToolAnchorLink>Go to the bulk generator above</ToolAnchorLink>.
          </p>
        </ContentSection>

        <ContentSection title="What you can make in bulk" id="uses">
          <Bullets
            items={[
              <>
                <strong>Product labels and inventory tags</strong>: a Website or Plain text code per item, with the SKU
                as the file name.
              </>,
              <>
                <strong>Event badges and team ID cards</strong>: a contact card (vCard) per attendee or employee,
                printed as a sheet with names under each code.
              </>,
              <>
                <strong>Table cards and room signs</strong>: Wi-Fi codes for each floor or venue, or a link per table.
              </>,
              <>
                <strong>Payment collection</strong>: UPI codes with a fixed amount and an invoice number in the note
                for each customer.
              </>,
              <>
                <strong>Classroom and training material</strong>: links to each lesson, worksheet or video.
              </>,
            ]}
          />
          <p>
            Bulk generation supports every QR type whose details fit in a single CSV row. Types built from lists, such
            as a multi-link page or a menu, are made one at a time in the{" "}
            <InlineLink href="/">single QR generator</InlineLink>.
          </p>
        </ContentSection>

        <ContentSection title="Private by design, even at scale" id="privacy">
          <p>
            Your spreadsheet is read and every QR code is drawn inside your browser. The file is never uploaded, which
            matters when it contains customer names, phone numbers or Wi-Fi passwords. The ZIP also includes an{" "}
            {code("index.csv")} listing each file name, label and encoded content, so you can check what went into
            each code.
          </p>
        </ContentSection>

        <FaqList
          faqs={[
            {
              q: "How many QR codes can I generate at once?",
              a: "Up to 1,000 rows from a CSV of up to 2 MB per batch. For more, split the file and run several batches.",
            },
            {
              q: "Can I name each QR code file?",
              a: "Yes. Fill in the filename column and each file in the ZIP uses that name. If it's empty, a name is made from the code's content.",
            },
            {
              q: "Can I put my logo on bulk QR codes?",
              a: (
                <>
                  Yes. Design a code with your logo in the <InlineLink href="/">studio</InlineLink> or save it as a
                  preset, then choose that design here. Every code in the batch uses it.
                </>
              ),
            },
            {
              q: "Can I create dynamic QR codes in bulk?",
              a: (
                <>
                  Not at the moment. Bulk generation creates static codes. Dynamic codes, whose link you can change
                  later, are created one at a time on the <InlineLink href="/dynamic">dynamic QR page</InlineLink>.
                </>
              ),
            },
            {
              q: "Which file format is best for printing?",
              a: "The PDF sheet is ready to print with cut guides. Choose SVG if a designer or print shop is placing the codes into their own layout, since vector files stay sharp at any size.",
            },
          ]}
        />

        <LinkGrid title="Related QR code tools" id="related" links={toolLinks(["url", "wifi", "vcard", "upi"])} />
        <LinkGrid title="Guides" id="guides" links={guideLinks(["custom", "staticVsDynamic"])} />
      </ContentColumn>
    </>
  );
}
