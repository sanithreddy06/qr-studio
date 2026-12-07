import { JsonLd } from "@/components/seo/content";
import { HomeContent } from "@/components/seo/home-content";
import { Studio } from "@/components/studio/studio";
import { AUTHOR, SITE_NAME, pageMetadata } from "@/lib/seo";
import { SITE_URL } from "@/lib/utils";

const description =
  "Free QR code generator with no sign-up. Make custom QR codes with your logo for links, Wi-Fi, vCards, UPI and 30+ types. Download PNG, SVG or PDF.";

export const metadata = pageMetadata({
  title: "Free QR Code Generator with Logo, No Sign-up · QR Studio",
  absoluteTitle: true,
  description,
  path: "/",
});

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description,
      inLanguage: "en",
      publisher: { "@id": `${SITE_URL}/#author` },
    },
    {
      "@type": "WebApplication",
      "@id": `${SITE_URL}/#app`,
      name: SITE_NAME,
      url: SITE_URL,
      description,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any (runs in a web browser)",
      browserRequirements: "Requires JavaScript and a modern web browser.",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      featureList: [
        "30+ QR code types including URL, Wi-Fi, vCard, UPI, WhatsApp, email and SMS",
        "Custom colours, gradients, dot patterns, corner styles, logos and frames",
        "PNG, SVG and PDF downloads",
        "Bulk QR code generation from CSV",
        "Editable dynamic QR codes with scan counts",
        "Scan verification before download",
      ],
      author: { "@id": `${SITE_URL}/#author` },
    },
    { "@type": "Person", "@id": `${SITE_URL}/#author`, name: AUTHOR.name, url: AUTHOR.url },
  ],
};

export default function HomePage() {
  return (
    <>
      <Studio />
      <HomeContent />
      <JsonLd data={structuredData} />
    </>
  );
}
