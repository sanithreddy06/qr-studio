import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/controls";
import { SITE_URL } from "@/lib/utils";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const description =
  "A beautiful, free QR code generator. 30+ QR types, a full design studio, PNG/SVG/PDF exports, bulk generation and editable dynamic codes — no sign-up, no ads, rendered privately in your browser.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "QR Studio — Beautiful QR codes, free", template: "%s · QR Studio" },
  description,
  applicationName: "QR Studio",
  authors: [{ name: "Sai Sanith", url: "https://saisanith.in" }],
  creator: "Sai Sanith",
  keywords: [
    "QR code generator",
    "free QR code",
    "QR code with logo",
    "Wi-Fi QR",
    "vCard QR",
    "UPI QR",
    "dynamic QR code",
    "bulk QR",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "QR Studio",
    title: "QR Studio — Beautiful QR codes, free",
    description,
  },
  twitter: { card: "summary_large_image", title: "QR Studio", description },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  themeColor: "#faf9f7",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col font-sans">
        <TooltipProvider>
          {children}
          <Toaster
            position="bottom-center"
            toastOptions={{
              classNames: {
                toast: "!rounded-xl !border-border !shadow-float !font-sans !text-[13.5px]",
              },
            }}
          />
        </TooltipProvider>
        <Analytics />
      </body>
    </html>
  );
}
