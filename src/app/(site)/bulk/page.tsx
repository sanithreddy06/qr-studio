import type { Metadata } from "next";
import { BulkStudio } from "@/components/bulk/bulk-studio";

export const metadata: Metadata = {
  title: "Bulk QR generator",
  description: "Generate hundreds of QR codes from a CSV and download them as a ZIP or printable PDF sheet.",
};

export default function Page() {
  return <BulkStudio />;
}
