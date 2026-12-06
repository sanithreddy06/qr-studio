import type { Metadata } from "next";
import { DynamicView } from "@/components/dynamic/dynamic-view";

export const metadata: Metadata = {
  title: "Dynamic QR codes",
  description: "Create QR codes whose destination you can change after printing. Free, no account required.",
};

export default function Page() {
  return <DynamicView />;
}
