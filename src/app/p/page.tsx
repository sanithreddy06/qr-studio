import type { Metadata } from "next";
import { HostedPage } from "@/components/hosted/hosted-page";

export const metadata: Metadata = {
  title: "Shared page",
  robots: { index: false, follow: false },
};

/** Renders hosted QR pages. All content lives in the URL fragment. */
export default function Page() {
  return <HostedPage />;
}
