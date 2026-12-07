import { Bullets, ContentSection, InlineLink, Steps } from "@/components/seo/content";
import { GuideLayout, guideMetadata } from "@/components/seo/guide-layout";
import { TOOL_PAGES } from "@/lib/site-pages";

const description =
  "A UPI QR code lets anyone pay you by scanning it with Google Pay, PhonePe, Paytm, BHIM or any other UPI app. This guide shows how to make one for your UPI ID, when to set a fixed amount, and how to test it before you share it.";

export const metadata = guideMetadata("upi", {
  title: "How to Create a UPI QR Code for Payments",
  description:
    "Create a UPI payment QR code for your UPI ID in a minute: find your UPI ID, choose a fixed or open amount, test it with ₹1, and print it. Free, no sign-up.",
});

const code = (s: string) => <code className="font-mono text-[13.5px]">{s}</code>;

export default function Page() {
  return (
    <GuideLayout
      guide="upi"
      description={description}
      cta={{ href: TOOL_PAGES.upi.path, label: "Open the UPI QR generator" }}
      related={["custom", "staticVsDynamic", "businessCard"]}
    >
      <ContentSection title="Find your UPI ID" id="upi-id">
        <p>
          Your UPI ID (also called a VPA, or virtual payment address) looks like {code("name@bank")}, for example{" "}
          {code("asha.k@okicici")} or {code("9876543210@ybl")}. Every UPI app shows it, usually on the profile screen or
          next to your QR code inside the app. If you have several bank accounts linked, each can have its own UPI ID,
          so pick the one for the account you want to receive money in.
        </p>
      </ContentSection>

      <ContentSection title="Step by step" id="steps">
        <Steps
          steps={[
            <>
              Open the <InlineLink href={TOOL_PAGES.upi.path}>UPI QR code generator</InlineLink>.
            </>,
            <>Enter your UPI ID. The generator checks it looks like a valid ID before making the code.</>,
            <>
              Enter the payee name. This is shown to the payer before they confirm, so use the name they&apos;ll
              recognise, ideally the one on your bank account.
            </>,
            <>
              Decide on the amount (see below). Leave it empty for an open amount, or enter a figure such as{" "}
              {code("499")} or {code("99.50")}.
            </>,
            <>Add a short note if it helps you match payments, such as an invoice or table number.</>,
            <>Download a PNG to share in chats, or a PDF to print for your counter.</>,
            <>Test it, as described further down, before sharing it with anyone.</>,
          ]}
        />
      </ContentSection>

      <ContentSection title="Fixed amount or open amount?" id="amount">
        <Bullets
          items={[
            <>
              <strong>Open amount</strong> (no amount in the code): best for a shop counter, tips, donations or
              anything where the total changes. The payer types the amount in their app.
            </>,
            <>
              <strong>Fixed amount</strong>: best for a specific invoice, a ticket or a fixed fee. The payer&apos;s app
              opens with the amount filled in, which avoids typos. Make a new code for each different amount, or use
              the <InlineLink href={TOOL_PAGES.bulk.path}>bulk generator</InlineLink> to make one per invoice from a
              spreadsheet.
            </>,
          ]}
        />
      </ContentSection>

      <ContentSection title="What the code contains" id="format">
        <p>A UPI QR code is a {code("upi://pay")} link with your details as parameters:</p>
        <pre className="overflow-x-auto rounded-xl bg-surface-muted px-4 py-3 font-mono text-[13px] whitespace-pre-wrap break-all text-foreground/85">
          upi://pay?pa=asha.k@okicici&amp;pn=Asha%20K&amp;am=499.00&amp;cu=INR&amp;tn=Invoice%2042
        </pre>
        <Bullets
          items={[
            <>
              {code("pa")}: payee address, your UPI ID
            </>,
            <>
              {code("pn")}: payee name
            </>,
            <>
              {code("am")}: amount in rupees (optional)
            </>,
            <>
              {code("cu")}: currency, always {code("INR")}
            </>,
            <>
              {code("tn")}: transaction note (optional)
            </>,
          ]}
        />
        <p>
          The code holds no bank account number or PIN, and it can&apos;t take money from anyone: the payer always
          confirms the payment with their own UPI PIN. QR Studio only writes these details into the code, in your
          browser. It never processes or sees payments, and charges nothing.
        </p>
      </ContentSection>

      <ContentSection title="Test before you share" id="testing">
        <Steps
          steps={[
            <>Scan the downloaded code with a UPI app on a different phone, or a different app on your own phone.</>,
            <>Check that the payee name and UPI ID shown are yours.</>,
            <>Pay ₹1 and confirm it arrives in the right bank account.</>,
            <>If you printed it, repeat the scan on the printed copy at its real size.</>,
          ]}
        />
      </ContentSection>

      <ContentSection title="Things to know" id="notes">
        <Bullets
          items={[
            <>
              <strong>Personal and business use.</strong> This creates a standard UPI payment QR for any UPI ID. UPI
              apps and banks set their own transaction limits, and some show extra prompts when paying a personal UPI
              ID. A registered business may prefer the verified merchant QR from its bank or payment provider, which
              can show a verified badge to payers.
            </>,
            <>
              <strong>Design.</strong> Payment apps scan fastest when the code is plain: dark on white, a small logo
              at most, and no low-contrast gradients.
            </>,
            <>
              <strong>Tampering.</strong> On a public counter, check now and then that nobody has covered your code
              with a sticker of their own. Placing the code behind the counter or in a stand helps.
            </>,
            <>
              <strong>Changes.</strong> The UPI ID is stored in the code, so if you change your UPI ID or bank, create
              and print a new code.
            </>,
          ]}
        />
      </ContentSection>
    </GuideLayout>
  );
}
