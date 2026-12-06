import type { Metadata } from "next";
import { HistoryView } from "@/components/history/history-view";

export const metadata: Metadata = {
  title: "History",
  description: "Your recently generated QR codes, stored privately in this browser.",
};

export default function Page() {
  return <HistoryView />;
}
