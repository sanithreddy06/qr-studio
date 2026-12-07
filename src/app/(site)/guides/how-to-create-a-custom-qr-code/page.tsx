import { Bullets, ContentSection, InlineLink, Steps } from "@/components/seo/content";
import { GuideLayout, guideMetadata } from "@/components/seo/guide-layout";
import { TOOL_PAGES } from "@/lib/site-pages";

const description =
  "A custom QR code uses your colours, your logo and a style that fits your brand, and it still scans first time. This guide covers what you can change, what you shouldn't, and how to check the result before you print.";

export const metadata = guideMetadata("custom", {
  title: "How to Create a Custom QR Code with Logo and Colours",
  description:
    "Design a custom QR code with your logo, brand colours, dot patterns and a frame, without breaking scanning. Covers contrast, error correction, logo size and testing. Free, no sign-up.",
});

export default function Page() {
  return (
    <GuideLayout
      guide="custom"
      description={description}
      cta={{ href: "/", label: "Open the QR code generator" }}
      related={["businessCard", "staticVsDynamic", "wifi"]}
    >
      <ContentSection title="Why customising works at all" id="why">
        <p>
          QR codes are built to survive damage. Each one contains extra recovery data, set by its{" "}
          <strong>error correction level</strong>: L recovers about 7% of the code, M about 15%, Q about 25% and H
          about 30%. That margin is what lets you round the squares, change colours or place a logo over the middle,
          and still have the code read correctly.
        </p>
        <p>
          The other thing a scanner relies on is <strong>contrast</strong>: it needs to tell the dark squares from the
          light background, and it needs to find the three large squares in the corners (the finder patterns) to know
          where the code is. Most customisation mistakes come from breaking one of these two things.
        </p>
      </ContentSection>

      <ContentSection title="Step by step" id="steps">
        <Steps
          steps={[
            <>
              Open the <InlineLink href="/">QR code generator</InlineLink>, choose a type (a{" "}
              <InlineLink href={TOOL_PAGES.url.path}>website link</InlineLink> is the most common) and fill in the
              content first. Content affects how dense the pattern is, so design last.
            </>,
            <>
              Start from a <strong>template</strong> in the Customise step if you want a quick, tested look, then
              adjust it.
            </>,
            <>
              Pick a <strong>dot style</strong> (square, rounded, extra-rounded, dots, classy or classy-rounded) and
              the <strong>corner styles</strong> for the three finder patterns. You can colour the corners separately
              for an accent.
            </>,
            <>
              Set the <strong>colours</strong>: a single colour or a linear or radial gradient for the code, and a
              background colour or a transparent background.
            </>,
            <>
              Add your <strong>logo</strong>. Error correction is switched to H automatically so the code can afford to
              lose the area under the logo.
            </>,
            <>
              Add a <strong>frame</strong>, such as a border or a label above or below the code with text like
              &ldquo;Scan for the menu&rdquo;.
            </>,
            <>
              Watch the <strong>scan check</strong> under the preview. It decodes your design with a real QR reader
              after every change and warns about low contrast.
            </>,
            <>
              Download PNG, SVG or PDF, and save the design as a preset if you&apos;ll reuse it, including in the{" "}
              <InlineLink href={TOOL_PAGES.bulk.path}>bulk generator</InlineLink>.
            </>,
          ]}
        />
      </ContentSection>

      <ContentSection title="Colour rules that keep codes scannable" id="colour">
        <Bullets
          items={[
            <>
              <strong>Dark on light.</strong> The code should be darker than its background. Light-on-dark
              (&ldquo;inverted&rdquo;) codes are read by many phones but not all scanners; QR Studio flags them.
            </>,
            <>
              <strong>Aim for strong contrast.</strong> A contrast ratio of 4:1 or more between the code and the
              background is a safe target. Pale brand colours such as yellow or light grey usually need to be
              darkened.
            </>,
            <>
              <strong>Gradients:</strong> make sure the lightest end of the gradient is still clearly darker than the
              background.
            </>,
            <>
              <strong>Transparent backgrounds</strong> are useful for placing the code on a design, but the surface
              it ends up on must be light and plain.
            </>,
          ]}
        />
      </ContentSection>

      <ContentSection title="Logos: how big is too big?" id="logo">
        <p>
          With error correction at H, a logo covering a modest part of the centre is safe. The bigger the logo, the
          less spare recovery remains for real-world problems such as glare, a crease or a low-quality camera. Keep
          the logo simple, give it a little padding so it doesn&apos;t touch the dots, and never cover the three
          corner squares. If the scan check turns amber or red, make the logo smaller.
        </p>
      </ContentSection>

      <ContentSection title="Size and spacing" id="size">
        <Bullets
          items={[
            "Leave a clear margin (quiet zone) around the code. Don't let text, borders or images touch it.",
            "Print at least about 2 cm (0.8 in) wide for close-up scanning, larger for denser codes or longer distances. Roughly one-tenth of the scanning distance is a useful guide.",
            "Shorter content means fewer, larger squares, which survive heavy styling better. For long links, a dynamic QR code keeps the pattern short.",
            "Use SVG for print. It stays sharp at any size, while a small PNG enlarged by a printer turns blurry.",
          ]}
        />
      </ContentSection>

      <ContentSection title="Test like your customers will" id="test">
        <p>
          The preview check is a strong first test, but a printed code meets glare, curves and older phones. Before a
          large print run, print one copy at the real size and scan it with the default camera app on an iPhone and an
          Android phone, from the distance people will actually stand, in the lighting where it will hang.
        </p>
      </ContentSection>
    </GuideLayout>
  );
}
