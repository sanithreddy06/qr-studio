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

const PAGE = TOOL_PAGES.upi;

export const metadata = pageMetadata({
  title: "Free UPI QR Code Generator for Payments",
  description:
    "Create a free UPI payment QR code for your UPI ID. Payers scan with Google Pay, PhonePe, Paytm, BHIM or any UPI app. Add an optional amount and note. No sign-up, no fees.",
  path: PAGE.path,
});

const code = (s: string) => <code className="font-mono text-[13.5px]">{s}</code>;

export default function Page() {
  return (
    <>
      <Studio
        initialTypeId="upi"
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
            UPI QR code generator. <span className="text-muted-foreground">Get paid by scan.</span>
          </>
        }
        intro="Enter your UPI ID and name to get a payment QR code that works with any UPI app. Add a fixed amount for a bill, or leave it open for tips and donations. Free, with no account and no fees from QR Studio."
      />

      <ContentColumn>
        <ContentSection title="How to create a UPI QR code" id="how-to">
          <Steps
            steps={[
              <>
                Enter your <strong>UPI ID</strong> (also called a VPA), such as {code("yourname@okaxis")}. You can
                find it in your UPI app&apos;s profile screen.
              </>,
              <>
                Enter the <strong>payee name</strong> to show on the payer&apos;s screen. Use the name on the bank
                account so payers can recognise you.
              </>,
              <>
                Optionally add an <strong>amount</strong> in rupees (for example 250 or 99.50) and a short{" "}
                <strong>note</strong> such as an order number. Leave the amount empty to let the payer type it.
              </>,
              <>
                Style the code, check the scan badge, then download a PNG to share or a PDF to print for your counter.
              </>,
              <>
                <strong>Test it:</strong> scan the code with your own phone from a different UPI app and send ₹1 to
                confirm the money reaches the right account.
              </>,
            ]}
          />
          <p>
            <ToolAnchorLink>Go to the UPI QR generator above</ToolAnchorLink>.
          </p>
        </ContentSection>

        <ContentSection title="What's inside a UPI QR code" id="format">
          <p>A UPI QR code is a payment link in the format defined for UPI apps, for example:</p>
          <pre className="overflow-x-auto rounded-xl bg-surface-muted px-4 py-3 font-mono text-[13px] whitespace-pre-wrap break-all text-foreground/85">
            upi://pay?pa=yourname@okaxis&amp;pn=Your%20Name&amp;am=250.00&amp;cu=INR&amp;tn=Order%201024
          </pre>
          <p>
            {code("pa")} is your UPI ID, {code("pn")} the payee name, {code("am")} the optional amount,{" "}
            {code("cu")} the currency (always INR) and {code("tn")} the note. Scanning it opens the payer&apos;s UPI
            app with these fields filled in; they confirm with their UPI PIN, and the money goes directly from their
            bank to yours.
          </p>
          <p>
            QR Studio never handles the payment. It only writes your details into the code, in your browser, so there
            are no fees, no middleman and nothing to sign up for.
          </p>
        </ContentSection>

        <ContentSection title="Good uses for a UPI QR code" id="uses">
          <Bullets
            items={[
              "Shops, stalls and home businesses: a printed code at the counter with no amount, so customers enter the bill.",
              "Invoices and bills: a code with the exact amount and invoice number in the note, so payments are easy to match.",
              "Tutors, freelancers and service providers: add the code to a message or PDF invoice.",
              "Events, fundraisers and splitting costs: share one code in a group chat.",
            ]}
          />
        </ContentSection>

        <ContentSection title="Before you print" id="tips">
          <Bullets
            items={[
              <>
                <strong>Double-check the UPI ID.</strong> A typo sends payments to the wrong account or fails. Scan and
                pay ₹1 to yourself first.
              </>,
              <>
                <strong>Keep it plain and high-contrast.</strong> Payment apps scan quickly in poor light when the code
                is dark on white. Skip heavy gradients and keep any logo small.
              </>,
              <>
                <strong>Personal vs merchant.</strong> This creates a standard UPI payment QR for any UPI ID. Some apps
                show extra warnings or apply their own limits when paying personal IDs; a registered business may also
                want the verified merchant QR from its bank or payment provider.
              </>,
              <>
                <strong>Watch for tampering.</strong> On public counters, check now and then that nobody has stuck a
                different code over yours.
              </>,
            ]}
          />
          <p>
            More detail, including how to find your UPI ID in popular apps, is in the guide{" "}
            <InlineLink href={GUIDE_PAGES.upi.path}>how to create a UPI QR code</InlineLink>.
          </p>
        </ContentSection>

        <FaqList
          faqs={[
            {
              q: "Which apps can pay with this UPI QR code?",
              a: "Any UPI app that scans QR codes, including Google Pay, PhonePe, Paytm, BHIM and the UPI apps from banks. The code uses the standard upi://pay format.",
            },
            {
              q: "Does QR Studio charge a fee or take a cut?",
              a: "No. QR Studio only generates the code. Payments go directly between the payer's bank and yours through UPI, and QR Studio never sees them.",
            },
            {
              q: "Can I set a fixed amount?",
              a: "Yes. Enter an amount between ₹0.01 and ₹10,00,000 with up to two decimal places. Leave it empty to let the payer enter any amount. Your bank and UPI app may apply their own per-transaction limits.",
            },
            {
              q: "Does a UPI QR code expire?",
              a: "No. The code contains your UPI ID, so it works for as long as that UPI ID is active. If you change your UPI ID or bank account, make a new code.",
            },
            {
              q: "Can I make UPI QR codes for many people or amounts at once?",
              a: (
                <>
                  Yes. The <InlineLink href={TOOL_PAGES.bulk.path}>bulk QR code generator</InlineLink> supports the
                  UPI type: download its CSV template, fill one row per code, and get a ZIP or a printable PDF sheet.
                </>
              ),
            },
          ]}
        />

        <LinkGrid title="Related QR code tools" id="related" links={toolLinks(["bulk", "url", "wifi", "vcard"])} />
        <LinkGrid title="Guides" id="guides" links={guideLinks(["upi", "custom"])} />
      </ContentColumn>
    </>
  );
}
