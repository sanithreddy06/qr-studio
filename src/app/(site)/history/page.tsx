import type { Metadata } from "next";
import { HistoryView } from "@/components/history/history-view";

// Per-browser content that is empty to crawlers: keep it out of search results.
export const metadata: Metadata = {
  title: "History",
  description: "Your recently generated QR codes, stored privately in this browser.",
  robots: { index: false, follow: true },
};

export default function Page() {
  return <HistoryView />;
}
