import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { SiteAnalytics } from "@/components/layout/site-analytics";
import { TooltipProvider } from "@/components/ui/controls";
import { AUTHOR } from "@/lib/seo";
import { SITE_URL } from "@/lib/utils";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
// Mono is only used for small labels, so it doesn't compete with the body font for early bandwidth.
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], preload: false });

const title = "Free QR Code Generator with Logo, No Sign-up · QR Studio";
const description =
  "Free QR code generator with no sign-up. Make custom QR codes with your logo for links, Wi-Fi, vCards, UPI and 30+ types. Download PNG, SVG or PDF.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // Pages set their own title, description, canonical and social tags via pageMetadata().
  title: { default: title, template: "%s · QR Studio" },
  description,
  applicationName: "QR Studio",
  authors: [{ name: AUTHOR.name, url: AUTHOR.url }],
  creator: AUTHOR.name,
  openGraph: { type: "website", siteName: "QR Studio", locale: "en", title, description },
  twitter: { card: "summary_large_image", title, description },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  themeColor: "#faf9f7",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
  // Draw edge to edge on notched phones; the layout pads itself with the safe-area insets.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col font-sans">
        <TooltipProvider>
          {children}
          <Toaster
            position="bottom-center"
            mobileOffset={{ bottom: "calc(16px + env(safe-area-inset-bottom))" }}
            offset={{ bottom: "calc(24px + env(safe-area-inset-bottom))" }}
            toastOptions={{
              classNames: {
                toast: "!rounded-xl !border-border !shadow-float !font-sans !text-[13.5px]",
              },
            }}
          />
        </TooltipProvider>
        {/* Vercel serves the analytics script; elsewhere (local builds, e2e) it would 404. */}
        {process.env.VERCEL ? <SiteAnalytics /> : null}
      </body>
    </html>
  );
}
