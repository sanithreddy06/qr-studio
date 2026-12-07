import { DynamicView } from "@/components/dynamic/dynamic-view";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Dynamic QR Code Generator: Free & Editable",
  description:
    "Create free dynamic QR codes whose link you can change after printing, with private scan counts. No account required: a secret key in your browser manages each code.",
  path: "/dynamic",
});

export default function Page() {
  return <DynamicView />;
}
