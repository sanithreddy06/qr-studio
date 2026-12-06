import type { Metadata } from "next";
import { ManageView } from "@/components/dynamic/dynamic-view";

export const metadata: Metadata = { title: "Manage dynamic code", robots: { index: false, follow: false } };

export default function Page() {
  return <ManageView />;
}
