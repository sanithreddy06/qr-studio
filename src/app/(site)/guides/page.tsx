import { Breadcrumbs, LinkGrid } from "@/components/seo/content";
import { pageMetadata } from "@/lib/seo";
import { GUIDES_INDEX, guideLinks, toolLinks } from "@/lib/site-pages";

export const metadata = pageMetadata({
  title: "QR Code Guides: WiFi, UPI, Business Cards & Design",
  description:
    "Practical guides to making QR codes that scan: Wi-Fi and UPI QR codes, business card codes, custom designs with logos, and static vs dynamic QR codes.",
  path: GUIDES_INDEX.path,
});

export default function Page() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-8 pb-20 sm:px-6 sm:pt-12">
      <Breadcrumbs
        className="mb-5"
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Guides", path: GUIDES_INDEX.path },
        ]}
      />
      <h1 className="text-[30px] leading-[1.15] font-semibold tracking-[-0.025em] sm:text-[38px]">QR code guides</h1>
      <p className="mt-3 text-[16px] leading-relaxed text-muted-foreground text-pretty">
        Clear, practical guides to creating QR codes that work in the real world, from what goes inside the code to
        printing and testing it.
      </p>
      <div className="mt-10 grid gap-12">
        <LinkGrid
          title="Guides"
          id="all-guides"
          links={guideLinks(["custom", "staticVsDynamic", "wifi", "upi", "businessCard"])}
        />
        <LinkGrid title="Free QR code generators" id="tools" links={toolLinks(["url", "wifi", "vcard", "upi", "bulk"])} />
      </div>
    </div>
  );
}
