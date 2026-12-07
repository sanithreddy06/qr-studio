/**
 * The site's public, indexable pages. Used by the sitemap, footer and the
 * "related" sections, so a new page only needs to be listed here once.
 */

export interface SitePage {
  path: string;
  /** Short link text. */
  name: string;
  /** One-line description for link cards. */
  blurb: string;
}

export const TOOL_PAGES = {
  url: {
    path: "/url-qr-code-generator",
    name: "URL QR code generator",
    blurb: "Turn any website link into a scannable, branded QR code.",
  },
  wifi: {
    path: "/wifi-qr-code-generator",
    name: "WiFi QR code generator",
    blurb: "Let guests join your network by scanning, without typing the password.",
  },
  vcard: {
    path: "/vcard-qr-code-generator",
    name: "vCard QR code generator",
    blurb: "Share your contact details so they save straight to a phone.",
  },
  upi: {
    path: "/upi-qr-code-generator",
    name: "UPI QR code generator",
    blurb: "Accept payments from any UPI app, with an optional fixed amount.",
  },
  bulk: {
    path: "/bulk-qr-code-generator",
    name: "Bulk QR code generator",
    blurb: "Create hundreds of QR codes from a CSV as a ZIP or printable PDF.",
  },
} satisfies Record<string, SitePage>;

export type ToolKey = keyof typeof TOOL_PAGES;

export interface GuidePage extends SitePage {
  published: string;
  updated: string;
}

export const GUIDES_INDEX: SitePage = {
  path: "/guides",
  name: "QR code guides",
  blurb: "Practical, step-by-step guides to creating QR codes that scan.",
};

export const GUIDE_PAGES = {
  wifi: {
    path: "/guides/how-to-create-a-wifi-qr-code",
    name: "How to create a WiFi QR code",
    blurb: "What goes inside a Wi-Fi QR code, which security setting to pick, and how to print it.",
    published: "2026-12-07",
    updated: "2026-12-07",
  },
  upi: {
    path: "/guides/how-to-create-a-upi-qr-code",
    name: "How to create a UPI QR code",
    blurb: "Make a payment QR for your UPI ID, with or without a fixed amount, and test it safely.",
    published: "2026-12-07",
    updated: "2026-12-07",
  },
  staticVsDynamic: {
    path: "/guides/static-vs-dynamic-qr-codes",
    name: "Static vs dynamic QR codes",
    blurb: "How the two kinds differ, what each is good for, and which one to print.",
    published: "2026-12-07",
    updated: "2026-12-07",
  },
  businessCard: {
    path: "/guides/qr-code-for-business-card",
    name: "How to create a QR code for a business card",
    blurb: "Choose between a vCard and a link, keep the code small enough to print, and test it.",
    published: "2026-12-07",
    updated: "2026-12-07",
  },
  custom: {
    path: "/guides/how-to-create-a-custom-qr-code",
    name: "How to create a custom QR code",
    blurb: "Colours, logos, patterns and frames, and the rules that keep a styled code scannable.",
    published: "2026-12-07",
    updated: "2026-12-07",
  },
} satisfies Record<string, GuidePage>;

export type GuideKey = keyof typeof GUIDE_PAGES;

export const toolLinks = (keys: ToolKey[]) =>
  keys.map((k) => ({ href: TOOL_PAGES[k].path, title: TOOL_PAGES[k].name, description: TOOL_PAGES[k].blurb }));

export const guideLinks = (keys: GuideKey[]) =>
  keys.map((k) => ({ href: GUIDE_PAGES[k].path, title: GUIDE_PAGES[k].name, description: GUIDE_PAGES[k].blurb }));
