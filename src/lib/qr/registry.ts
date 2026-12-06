/* eslint-disable @typescript-eslint/no-explicit-any */
import { z } from "zod";
import { hostedUrl } from "@/lib/hosted/codec";
import { isHttpUrl, normalizeWebUrl } from "@/lib/security/url";
import { slugify } from "@/lib/utils";
import {
  UPI_VPA_PATTERN,
  encodeGeo,
  encodeGoogleReview,
  encodeMailto,
  encodeMapsSearch,
  encodeSms,
  encodeTel,
  encodeUpi,
  encodeVCard,
  encodeVEvent,
  encodeWhatsApp,
  encodeWifi,
  parseLocalDateTime,
} from "./encoders";
import {
  type FieldDef,
  bool,
  customUri,
  email,
  internationalPhone,
  isBlank,
  optionalEmail,
  optionalPhone,
  optionalText,
  optionalWebUrl,
  phone,
  required,
  webUrl,
} from "./fields";
import { SOCIAL, resolveSocial } from "./social";

export type Values = Record<string, any>;

export type CategoryId =
  | "web"
  | "personal"
  | "communication"
  | "connectivity"
  | "business"
  | "location"
  | "events"
  | "documents"
  | "general";

export const CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: "web", label: "Web & social" },
  { id: "personal", label: "Personal" },
  { id: "communication", label: "Communication" },
  { id: "connectivity", label: "Wi-Fi" },
  { id: "business", label: "Business" },
  { id: "location", label: "Location" },
  { id: "events", label: "Events" },
  { id: "documents", label: "Documents" },
  { id: "general", label: "General" },
];

export type IconName =
  | "globe"
  | "youtube"
  | "instagram"
  | "linkedin"
  | "github"
  | "facebook"
  | "links"
  | "contact"
  | "resume"
  | "portfolio"
  | "signature"
  | "phone"
  | "mail"
  | "sms"
  | "whatsapp"
  | "wifi"
  | "wifi-hidden"
  | "upi"
  | "menu"
  | "product"
  | "review"
  | "feedback"
  | "maps"
  | "gps"
  | "address"
  | "calendar"
  | "event"
  | "registration"
  | "pdf"
  | "cloud"
  | "app"
  | "text"
  | "custom";

export interface QRTypeDef {
  id: string;
  name: string;
  description: string;
  category: CategoryId;
  icon: IconName;
  /** "hosted" types encode a QR Studio page link whose content lives in the URL. */
  output: "static" | "hosted";
  fields: FieldDef[];
  schema: z.ZodType<Values>;
  defaults: Values;
  /** Example values used for the template CSV and empty-state hints. */
  example: Values;
  encode: (v: Values) => string;
  /** Short human label for filenames and history. */
  label: (v: Values) => string;
  keywords?: string[];
}

const url = (v: string) => normalizeWebUrl(v);
const hostOf = (v: string) => {
  try {
    return new URL(url(v)).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

function socialType(opts: {
  id: keyof typeof SOCIAL;
  name: string;
  description: string;
  placeholder: string;
  example: string;
  help: string;
}): QRTypeDef {
  const network = SOCIAL[opts.id];
  return {
    id: opts.id,
    name: opts.name,
    description: opts.description,
    category: "web",
    icon: opts.id as IconName,
    output: "static",
    fields: [
      {
        name: "profile",
        label: `${opts.name} username or link`,
        kind: "text",
        placeholder: opts.placeholder,
        description: opts.help,
        autoComplete: "off",
      },
    ],
    schema: z.object({
      profile: required("Username or link", 2048).refine(
        (v) => resolveSocial(network, v) !== null,
        `Enter a ${opts.name} username or a ${opts.name} link.`,
      ),
    }),
    defaults: { profile: "" },
    example: { profile: opts.example },
    encode: (v) => resolveSocial(network, v.profile)!,
    label: (v) => `${opts.id}-${v.profile}`,
  };
}

function linkType(opts: {
  id: string;
  name: string;
  description: string;
  category: CategoryId;
  icon: IconName;
  urlLabel: string;
  placeholder: string;
  example: string;
  help?: string;
  keywords?: string[];
  check?: (url: string) => string | null;
}): QRTypeDef {
  return {
    id: opts.id,
    name: opts.name,
    description: opts.description,
    category: opts.category,
    icon: opts.icon,
    output: "static",
    keywords: opts.keywords,
    fields: [
      {
        name: "url",
        label: opts.urlLabel,
        kind: "url",
        placeholder: opts.placeholder,
        description: opts.help,
        inputMode: "url",
      },
    ],
    schema: z.object({
      url: webUrl(opts.urlLabel).superRefine((v, ctx) => {
        const problem = opts.check?.(url(v));
        if (problem) ctx.addIssue({ code: "custom", message: problem });
      }),
    }),
    defaults: { url: "" },
    example: { url: opts.example },
    encode: (v) => url(v.url),
    label: (v) => `${opts.id}-${hostOf(v.url)}`,
  };
}

const WIFI_FIELDS = (hidden: boolean): FieldDef[] => [
  {
    name: "ssid",
    label: "Network name (SSID)",
    kind: "text",
    placeholder: hidden ? "Exact hidden network name" : "Home Wi-Fi",
    autoComplete: "off",
    description: hidden ? "Hidden networks need the exact name, including capitals." : undefined,
  },
  {
    name: "security",
    label: "Security",
    kind: "select",
    half: true,
    options: [
      { value: "WPA", label: "WPA / WPA2 / WPA3" },
      { value: "WEP", label: "WEP (legacy)" },
      { value: "nopass", label: "None (open network)" },
    ],
  },
  {
    name: "password",
    label: "Password",
    kind: "password",
    half: true,
    autoComplete: "off",
    showWhen: { field: "security", equals: ["WPA", "WEP"] },
  },
];

const wifiSchema = z
  .object({
    ssid: required("Network name", 32),
    security: z.enum(["WPA", "WEP", "nopass"]),
    password: z.string().max(63, "Wi-Fi passwords are at most 63 characters.").optional(),
  })
  .superRefine((v, ctx) => {
    if (v.security === "WPA" && (v.password ?? "").length < 8) {
      ctx.addIssue({
        code: "custom",
        path: ["password"],
        message: "WPA passwords are at least 8 characters.",
      });
    }
    if (v.security === "WEP" && !/^(.{5}|.{13}|[0-9a-fA-F]{10}|[0-9a-fA-F]{26})$/.test(v.password ?? "")) {
      ctx.addIssue({
        code: "custom",
        path: ["password"],
        message: "WEP keys are 5 or 13 characters (or 10/26 hex digits).",
      });
    }
  });

function eventDates(v: Values) {
  const allDay = Boolean(v.allDay);
  const start = allDay ? parseLocalDateTime(v.startDate) : parseLocalDateTime(v.start);
  const endRaw = allDay ? v.endDate : v.end;
  let end = endRaw ? parseLocalDateTime(endRaw) : null;
  if (!end && start) end = allDay ? start : new Date(start.getTime() + 60 * 60 * 1000);
  return { allDay, start, end };
}

const EVENT_TIME_FIELDS: FieldDef[] = [
  { name: "allDay", label: "All-day event", kind: "switch" },
  { name: "start", label: "Starts", kind: "datetime", half: true, showWhen: { field: "allDay", equals: false } },
  {
    name: "end",
    label: "Ends",
    kind: "datetime",
    half: true,
    optional: true,
    showWhen: { field: "allDay", equals: false },
  },
  { name: "startDate", label: "First day", kind: "date", half: true, showWhen: { field: "allDay", equals: true } },
  {
    name: "endDate",
    label: "Last day",
    kind: "date",
    half: true,
    optional: true,
    showWhen: { field: "allDay", equals: true },
  },
];

const eventTimeSchema = {
  allDay: bool(),
  start: z.string().optional(),
  end: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
};

function refineEventTimes(v: Values, ctx: z.RefinementCtx) {
  const { allDay, start, end } = eventDates(v);
  const startField = allDay ? "startDate" : "start";
  const endField = allDay ? "endDate" : "end";
  if (!start) {
    ctx.addIssue({ code: "custom", path: [startField], message: "Choose when the event starts." });
    return;
  }
  if (end && end.getTime() < start.getTime()) {
    ctx.addIssue({ code: "custom", path: [endField], message: "The end must be after the start." });
  }
}

function hostedLink(doc: Parameters<typeof hostedUrl>[0]) {
  return hostedUrl(doc);
}

// ----------------------------------------------------------------- registry

export const QR_TYPES: QRTypeDef[] = [
  // ------------------------------------------------ Web & social
  linkType({
    id: "url",
    name: "Website",
    description: "Open any web page",
    category: "web",
    icon: "globe",
    urlLabel: "Website URL",
    placeholder: "example.com",
    example: "https://qr.saisanith.in",
    keywords: ["link", "url", "site", "web"],
  }),
  socialType({
    id: "youtube",
    name: "YouTube",
    description: "Channel or video",
    placeholder: "@channel or youtube.com/watch?v=…",
    example: "https://www.youtube.com/@Google",
    help: "Paste a video or channel link, or type a channel @handle.",
  }),
  socialType({
    id: "instagram",
    name: "Instagram",
    description: "Profile or post",
    placeholder: "@username",
    example: "instagram",
    help: "Type a username, or paste a profile, post or reel link.",
  }),
  socialType({
    id: "linkedin",
    name: "LinkedIn",
    description: "Profile or company page",
    placeholder: "your-profile-name or linkedin.com/company/…",
    example: "https://www.linkedin.com/company/linkedin/",
    help: "A bare name opens linkedin.com/in/<name>. Paste a link for company pages.",
  }),
  socialType({
    id: "github",
    name: "GitHub",
    description: "Profile or repository",
    placeholder: "username or username/repo",
    example: "sanithreddy06",
    help: "Type a username, owner/repository, or paste any github.com link.",
  }),
  socialType({
    id: "facebook",
    name: "Facebook",
    description: "Profile or page",
    placeholder: "pagename or facebook.com/…",
    example: "https://www.facebook.com/facebook",
    help: "Type a page username or paste a facebook.com link.",
  }),
  {
    id: "links",
    name: "Multiple links",
    description: "A link-in-bio page",
    category: "web",
    icon: "links",
    output: "hosted",
    keywords: ["link in bio", "linktree", "multiple", "list"],
    fields: [
      { name: "title", label: "Page title", kind: "text", placeholder: "Sai Sanith" },
      {
        name: "bio",
        label: "Short description",
        kind: "textarea",
        optional: true,
        rows: 2,
        placeholder: "Engineer · Builder",
        maxLength: 200,
      },
      {
        name: "links",
        label: "Links",
        kind: "list",
        itemLabel: "link",
        minItems: 1,
        maxItems: 12,
        itemFields: [
          { name: "label", label: "Label", kind: "text", placeholder: "Portfolio", half: true },
          { name: "url", label: "URL", kind: "url", placeholder: "example.com", half: true },
        ],
      },
    ],
    schema: z.object({
      title: required("Page title", 80),
      bio: optionalText(200),
      links: z
        .array(z.object({ label: required("Label", 60), url: webUrl("URL") }))
        .min(1, "Add at least one link.")
        .max(12, "Up to 12 links."),
    }),
    defaults: {
      title: "",
      bio: "",
      links: [
        { label: "", url: "" },
        { label: "", url: "" },
      ],
    },
    example: {
      title: "QR Studio",
      bio: "Free QR codes, made beautifully.",
      links: [
        { label: "Website", url: "https://qr.saisanith.in" },
        { label: "Source code", url: "https://github.com/sanithreddy06/qr-studio" },
      ],
    },
    encode: (v) =>
      hostedLink({
        t: "links",
        title: v.title,
        bio: v.bio,
        links: v.links.map((l: Values) => ({ label: l.label, url: url(l.url) })),
      }),
    label: (v) => `links-${v.title}`,
  },

  // ------------------------------------------------ Personal & professional
  {
    id: "vcard",
    name: "Contact card",
    description: "Save a contact (vCard)",
    category: "personal",
    icon: "contact",
    output: "static",
    keywords: ["vcard", "contact", "business card", "phone book"],
    fields: [
      { name: "firstName", label: "First name", kind: "text", half: true, autoComplete: "given-name" },
      { name: "lastName", label: "Last name", kind: "text", half: true, optional: true, autoComplete: "family-name" },
      {
        name: "organization",
        label: "Company",
        kind: "text",
        half: true,
        optional: true,
        autoComplete: "organization",
      },
      {
        name: "jobTitle",
        label: "Job title",
        kind: "text",
        half: true,
        optional: true,
        autoComplete: "organization-title",
      },
      {
        name: "mobile",
        label: "Mobile",
        kind: "tel",
        half: true,
        optional: true,
        placeholder: "+91 98765 43210",
        autoComplete: "tel",
      },
      { name: "workPhone", label: "Work phone", kind: "tel", half: true, optional: true },
      { name: "email", label: "Email", kind: "email", half: true, optional: true, autoComplete: "email" },
      { name: "website", label: "Website", kind: "url", half: true, optional: true, placeholder: "example.com" },
      { name: "street", label: "Street address", kind: "text", optional: true, autoComplete: "street-address" },
      { name: "city", label: "City", kind: "text", half: true, optional: true, autoComplete: "address-level2" },
      {
        name: "region",
        label: "State / region",
        kind: "text",
        half: true,
        optional: true,
        autoComplete: "address-level1",
      },
      {
        name: "postalCode",
        label: "Postal code",
        kind: "text",
        half: true,
        optional: true,
        autoComplete: "postal-code",
      },
      { name: "country", label: "Country", kind: "text", half: true, optional: true, autoComplete: "country-name" },
      { name: "note", label: "Note", kind: "textarea", optional: true, rows: 2, maxLength: 300 },
    ],
    schema: z
      .object({
        firstName: optionalText(60),
        lastName: optionalText(60),
        organization: optionalText(100),
        jobTitle: optionalText(100),
        mobile: optionalPhone(),
        workPhone: optionalPhone(),
        email: optionalEmail(),
        website: optionalWebUrl(),
        street: optionalText(120),
        city: optionalText(60),
        region: optionalText(60),
        postalCode: optionalText(20),
        country: optionalText(60),
        note: optionalText(300),
      })
      .superRefine((v, ctx) => {
        if (isBlank(v.firstName) && isBlank(v.lastName) && isBlank(v.organization)) {
          ctx.addIssue({ code: "custom", path: ["firstName"], message: "Add a name or a company." });
        }
      }),
    defaults: {
      firstName: "",
      lastName: "",
      organization: "",
      jobTitle: "",
      mobile: "",
      workPhone: "",
      email: "",
      website: "",
      street: "",
      city: "",
      region: "",
      postalCode: "",
      country: "",
      note: "",
    },
    example: {
      firstName: "Sai",
      lastName: "Sanith",
      organization: "QR Studio",
      jobTitle: "Engineer",
      mobile: "+91 98765 43210",
      email: "hello@example.com",
      website: "https://qr.saisanith.in",
    },
    encode: (v) => encodeVCard({ ...v, website: v.website ? url(v.website) : undefined }),
    label: (v) => `contact-${[v.firstName, v.lastName].filter(Boolean).join(" ") || v.organization}`,
  },
  linkType({
    id: "resume",
    name: "Resume",
    description: "Link to your CV",
    category: "personal",
    icon: "resume",
    urlLabel: "Resume link",
    placeholder: "drive.google.com/… or yoursite.com/resume.pdf",
    example: "https://example.com/resume.pdf",
    help: 'Make sure the link is shared publicly ("Anyone with the link can view").',
    keywords: ["cv", "resume", "job"],
  }),
  linkType({
    id: "portfolio",
    name: "Portfolio",
    description: "Showcase your work",
    category: "personal",
    icon: "portfolio",
    urlLabel: "Portfolio URL",
    placeholder: "yourname.dev",
    example: "https://saisanith.in",
    keywords: ["portfolio", "work", "behance", "dribbble"],
  }),
  {
    id: "signature",
    name: "Email signature",
    description: "A digital business card page",
    category: "personal",
    icon: "signature",
    output: "hosted",
    keywords: ["signature", "business card", "profile card"],
    fields: [
      { name: "name", label: "Full name", kind: "text", autoComplete: "name" },
      { name: "title", label: "Job title", kind: "text", half: true, optional: true },
      { name: "company", label: "Company", kind: "text", half: true, optional: true },
      { name: "email", label: "Email", kind: "email", half: true, optional: true },
      { name: "phone", label: "Phone", kind: "tel", half: true, optional: true },
      { name: "website", label: "Website", kind: "url", half: true, optional: true },
      { name: "linkedin", label: "LinkedIn URL", kind: "url", half: true, optional: true },
    ],
    schema: z.object({
      name: required("Full name", 80),
      title: optionalText(80),
      company: optionalText(80),
      email: optionalEmail(),
      phone: optionalPhone(),
      website: optionalWebUrl(),
      linkedin: optionalWebUrl(),
    }),
    defaults: { name: "", title: "", company: "", email: "", phone: "", website: "", linkedin: "" },
    example: {
      name: "Sai Sanith",
      title: "Software Engineer",
      company: "QR Studio",
      email: "hello@example.com",
      website: "https://saisanith.in",
    },
    encode: (v) =>
      hostedLink({
        t: "card",
        name: v.name,
        title: v.title,
        company: v.company,
        email: v.email || undefined,
        phone: v.phone,
        website: v.website ? url(v.website) : undefined,
        linkedin: v.linkedin ? url(v.linkedin) : undefined,
      }),
    label: (v) => `card-${v.name}`,
  },

  // ------------------------------------------------ Communication
  {
    id: "phone",
    name: "Phone call",
    description: "Dial a number",
    category: "communication",
    icon: "phone",
    output: "static",
    keywords: ["call", "tel", "phone"],
    fields: [{ name: "phone", label: "Phone number", kind: "tel", placeholder: "+91 98765 43210", inputMode: "tel" }],
    schema: z.object({ phone: phone() }),
    defaults: { phone: "" },
    example: { phone: "+91 98765 43210" },
    encode: (v) => encodeTel(v.phone),
    label: (v) => `call-${v.phone}`,
  },
  {
    id: "email",
    name: "Email",
    description: "Compose an email",
    category: "communication",
    icon: "mail",
    output: "static",
    keywords: ["mailto", "email"],
    fields: [
      { name: "to", label: "Send to", kind: "email", placeholder: "hello@example.com" },
      { name: "subject", label: "Subject", kind: "text", optional: true },
      { name: "body", label: "Message", kind: "textarea", optional: true, rows: 3, maxLength: 1000 },
    ],
    schema: z.object({ to: email("Recipient"), subject: optionalText(200), body: optionalText(1000) }),
    defaults: { to: "", subject: "", body: "" },
    example: { to: "hello@example.com", subject: "Hello", body: "" },
    encode: (v) => encodeMailto(v as { to: string }),
    label: (v) => `email-${v.to}`,
  },
  {
    id: "sms",
    name: "SMS",
    description: "Send a text message",
    category: "communication",
    icon: "sms",
    output: "static",
    keywords: ["text message", "sms"],
    fields: [
      { name: "phone", label: "Phone number", kind: "tel", placeholder: "+91 98765 43210", inputMode: "tel" },
      { name: "message", label: "Message", kind: "textarea", optional: true, rows: 3, maxLength: 500 },
    ],
    schema: z.object({ phone: phone(), message: optionalText(500) }),
    defaults: { phone: "", message: "" },
    example: { phone: "+91 98765 43210", message: "Hi!" },
    encode: (v) => encodeSms(v.phone, v.message),
    label: (v) => `sms-${v.phone}`,
  },
  {
    id: "whatsapp",
    name: "WhatsApp",
    description: "Start a chat",
    category: "communication",
    icon: "whatsapp",
    output: "static",
    keywords: ["whatsapp", "chat", "wa.me"],
    fields: [
      {
        name: "phone",
        label: "WhatsApp number",
        kind: "tel",
        placeholder: "+91 98765 43210",
        description: "Include the country code.",
        inputMode: "tel",
      },
      { name: "message", label: "Pre-filled message", kind: "textarea", optional: true, rows: 3, maxLength: 500 },
    ],
    schema: z.object({ phone: internationalPhone("WhatsApp number"), message: optionalText(500) }),
    defaults: { phone: "", message: "" },
    example: { phone: "+91 98765 43210", message: "Hello!" },
    encode: (v) => encodeWhatsApp(v.phone, v.message),
    label: (v) => `whatsapp-${v.phone}`,
  },

  // ------------------------------------------------ Connectivity
  {
    id: "wifi",
    name: "Wi-Fi",
    description: "Join a network instantly",
    category: "connectivity",
    icon: "wifi",
    output: "static",
    keywords: ["wifi", "wireless", "network", "password"],
    fields: WIFI_FIELDS(false),
    schema: wifiSchema,
    defaults: { ssid: "", security: "WPA", password: "" },
    example: { ssid: "Studio Guest", security: "WPA", password: "welcome2026" },
    encode: (v) => encodeWifi({ ssid: v.ssid, security: v.security, password: v.password }),
    label: (v) => `wifi-${v.ssid}`,
  },
  {
    id: "wifi-hidden",
    name: "Hidden Wi-Fi",
    description: "Network that doesn't broadcast",
    category: "connectivity",
    icon: "wifi-hidden",
    output: "static",
    keywords: ["hidden", "wifi", "ssid"],
    fields: WIFI_FIELDS(true),
    schema: wifiSchema,
    defaults: { ssid: "", security: "WPA", password: "" },
    example: { ssid: "Studio Private", security: "WPA", password: "welcome2026" },
    encode: (v) => encodeWifi({ ssid: v.ssid, security: v.security, password: v.password, hidden: true }),
    label: (v) => `wifi-hidden-${v.ssid}`,
  },

  // ------------------------------------------------ Business
  {
    id: "upi",
    name: "UPI payment",
    description: "Get paid with any UPI app",
    category: "business",
    icon: "upi",
    output: "static",
    keywords: ["upi", "payment", "gpay", "phonepe", "paytm", "bhim", "india"],
    fields: [
      { name: "vpa", label: "UPI ID", kind: "text", placeholder: "name@okbank", autoComplete: "off", half: true },
      { name: "name", label: "Payee name", kind: "text", placeholder: "Sai Sanith", half: true },
      {
        name: "amount",
        label: "Amount (₹)",
        kind: "number",
        optional: true,
        inputMode: "decimal",
        placeholder: "Leave empty to let the payer choose",
        half: true,
      },
      { name: "note", label: "Note", kind: "text", optional: true, placeholder: "Order #1024", half: true },
    ],
    schema: z.object({
      vpa: required("UPI ID", 300).refine((v) => UPI_VPA_PATTERN.test(v), "Enter a UPI ID like name@bank."),
      name: required("Payee name", 80),
      amount: z
        .string()
        .trim()
        .refine((v) => v === "" || /^\d{1,7}(\.\d{1,2})?$/.test(v), "Enter an amount like 250 or 99.50.")
        .refine(
          (v) => v === "" || (Number(v) > 0 && Number(v) <= 1_000_000),
          "Amount must be between ₹0.01 and ₹10,00,000.",
        )
        .optional(),
      note: optionalText(80),
    }),
    defaults: { vpa: "", name: "", amount: "", note: "" },
    example: { vpa: "sanith@okaxis", name: "Sai Sanith", amount: "250", note: "Coffee" },
    encode: (v) => encodeUpi(v as { vpa: string; name: string }),
    label: (v) => `upi-${v.vpa}`,
  },
  {
    id: "menu",
    name: "Restaurant menu",
    description: "A clean mobile menu page",
    category: "business",
    icon: "menu",
    output: "hosted",
    keywords: ["menu", "restaurant", "cafe", "food"],
    fields: [
      { name: "name", label: "Restaurant name", kind: "text", half: true },
      { name: "currency", label: "Currency symbol", kind: "text", half: true, optional: true, placeholder: "₹" },
      { name: "note", label: "Note", kind: "text", optional: true, placeholder: "Open daily 8am – 10pm" },
      {
        name: "items",
        label: "Menu items",
        kind: "list",
        itemLabel: "item",
        minItems: 1,
        maxItems: 40,
        itemFields: [
          { name: "section", label: "Section", kind: "text", placeholder: "Coffee", half: true, optional: true },
          { name: "name", label: "Item", kind: "text", placeholder: "Filter coffee", half: true },
          { name: "price", label: "Price", kind: "text", placeholder: "120", half: true, optional: true },
          {
            name: "description",
            label: "Description",
            kind: "text",
            placeholder: "House blend",
            half: true,
            optional: true,
          },
        ],
      },
      {
        name: "url",
        label: "Full menu or ordering link",
        kind: "url",
        optional: true,
        placeholder: "example.com/menu",
      },
    ],
    schema: z.object({
      name: required("Restaurant name", 80),
      currency: optionalText(4),
      note: optionalText(200),
      items: z
        .array(
          z.object({
            section: optionalText(40),
            name: required("Item name", 60),
            price: optionalText(12),
            description: optionalText(120),
          }),
        )
        .min(1, "Add at least one item.")
        .max(40, "Up to 40 items."),
      url: optionalWebUrl(),
    }),
    defaults: {
      name: "",
      currency: "₹",
      note: "",
      items: [{ section: "", name: "", price: "", description: "" }],
      url: "",
    },
    example: {
      name: "Studio Café",
      currency: "₹",
      items: [
        { section: "Coffee", name: "Filter coffee", price: "80", description: "" },
        { section: "Coffee", name: "Cold brew", price: "160", description: "" },
      ],
    },
    encode: (v) =>
      hostedLink({
        t: "menu",
        name: v.name,
        currency: v.currency,
        note: v.note,
        items: v.items,
        url: v.url ? url(v.url) : undefined,
      }),
    label: (v) => `menu-${v.name}`,
  },
  {
    id: "product",
    name: "Product info",
    description: "Details, specs and a buy link",
    category: "business",
    icon: "product",
    output: "hosted",
    keywords: ["product", "packaging", "label", "spec"],
    fields: [
      { name: "name", label: "Product name", kind: "text", half: true },
      { name: "brand", label: "Brand", kind: "text", half: true, optional: true },
      { name: "price", label: "Price", kind: "text", half: true, optional: true, placeholder: "₹1,499" },
      { name: "sku", label: "SKU / model", kind: "text", half: true, optional: true },
      { name: "description", label: "Description", kind: "textarea", optional: true, rows: 3, maxLength: 400 },
      {
        name: "specs",
        label: "Specifications",
        kind: "list",
        itemLabel: "spec",
        minItems: 0,
        maxItems: 12,
        itemFields: [
          { name: "k", label: "Name", kind: "text", placeholder: "Weight", half: true },
          { name: "v", label: "Value", kind: "text", placeholder: "250 g", half: true },
        ],
      },
      { name: "url", label: "Product or buy link", kind: "url", optional: true },
    ],
    schema: z.object({
      name: required("Product name", 80),
      brand: optionalText(60),
      price: optionalText(24),
      sku: optionalText(40),
      description: optionalText(400),
      specs: z
        .array(z.object({ k: required("Name", 30), v: required("Value", 80) }))
        .max(12)
        .optional(),
      url: optionalWebUrl(),
    }),
    defaults: { name: "", brand: "", price: "", sku: "", description: "", specs: [], url: "" },
    example: { name: "Ceramic Pour-over", brand: "Studio", price: "₹1,499", description: "Hand-glazed dripper." },
    encode: (v) =>
      hostedLink({
        t: "product",
        name: v.name,
        brand: v.brand,
        price: v.price,
        sku: v.sku,
        description: v.description,
        specs: v.specs,
        url: v.url ? url(v.url) : undefined,
      }),
    label: (v) => `product-${v.name}`,
  },
  {
    id: "review",
    name: "Google review",
    description: "Ask customers for a review",
    category: "business",
    icon: "review",
    output: "static",
    keywords: ["google", "review", "rating", "place id"],
    fields: [
      {
        name: "placeId",
        label: "Google Place ID or review link",
        kind: "text",
        placeholder: "ChIJ… or g.page/r/…/review",
        description:
          "Find your Place ID with Google's Place ID Finder, or paste the “Ask for reviews” link from your Business Profile.",
        autoComplete: "off",
      },
    ],
    schema: z.object({
      placeId: required("Place ID or link", 2048).refine(
        (v) => /^[A-Za-z0-9_-]{16,300}$/.test(v) || isHttpUrl(normalizeWebUrl(v)),
        "Enter a Place ID (starts with ChIJ…) or a review link.",
      ),
    }),
    defaults: { placeId: "" },
    example: { placeId: "ChIJN1t_tDeuEmsRUsoyG83frY4" },
    encode: (v) => (/^[A-Za-z0-9_-]{16,300}$/.test(v.placeId) ? encodeGoogleReview(v.placeId) : url(v.placeId)),
    label: () => "google-review",
  },
  linkType({
    id: "feedback",
    name: "Feedback form",
    description: "Google Forms, Typeform and more",
    category: "business",
    icon: "feedback",
    urlLabel: "Form link",
    placeholder: "forms.gle/…",
    example: "https://forms.gle/example",
    keywords: ["survey", "form", "feedback", "typeform"],
  }),

  // ------------------------------------------------ Location
  {
    id: "maps",
    name: "Google Maps",
    description: "A place on the map",
    category: "location",
    icon: "maps",
    output: "static",
    keywords: ["map", "place", "directions"],
    fields: [
      {
        name: "query",
        label: "Place name or Google Maps link",
        kind: "text",
        placeholder: "Charminar, Hyderabad or maps.app.goo.gl/…",
      },
    ],
    schema: z.object({ query: required("Place", 2048) }),
    defaults: { query: "" },
    example: { query: "Charminar, Hyderabad" },
    encode: (v) => {
      const asUrl = normalizeWebUrl(v.query);
      return /^https?:\/\//i.test(v.query.trim()) ||
        (isHttpUrl(asUrl) && /(google\.[a-z.]+|goo\.gl)/.test(hostOf(asUrl)))
        ? asUrl
        : encodeMapsSearch(v.query);
    },
    label: (v) => `map-${v.query}`,
  },
  {
    id: "gps",
    name: "GPS coordinates",
    description: "Exact latitude & longitude",
    category: "location",
    icon: "gps",
    output: "static",
    keywords: ["latitude", "longitude", "geo", "coordinates"],
    fields: [
      { name: "lat", label: "Latitude", kind: "number", half: true, placeholder: "17.3616", inputMode: "decimal" },
      { name: "lng", label: "Longitude", kind: "number", half: true, placeholder: "78.4747", inputMode: "decimal" },
      {
        name: "format",
        label: "Opens in",
        kind: "select",
        options: [
          { value: "maps", label: "Google Maps link (works on every phone)" },
          { value: "geo", label: "geo: URI (device's default maps app)" },
        ],
      },
    ],
    schema: z.object({
      lat: z
        .string()
        .trim()
        .min(1, "Latitude is required.")
        .refine(
          (v) => /^-?\d{1,2}(\.\d+)?$/.test(v) && Math.abs(Number(v)) <= 90,
          "Latitude must be between -90 and 90.",
        ),
      lng: z
        .string()
        .trim()
        .min(1, "Longitude is required.")
        .refine(
          (v) => /^-?\d{1,3}(\.\d+)?$/.test(v) && Math.abs(Number(v)) <= 180,
          "Longitude must be between -180 and 180.",
        ),
      format: z.enum(["maps", "geo"]),
    }),
    defaults: { lat: "", lng: "", format: "maps" },
    example: { lat: "17.3616", lng: "78.4747", format: "maps" },
    encode: (v) => encodeGeo(Number(v.lat), Number(v.lng), v.format),
    label: (v) => `gps-${v.lat}-${v.lng}`,
  },
  {
    id: "address",
    name: "Address",
    description: "Directions to an address",
    category: "location",
    icon: "address",
    output: "static",
    keywords: ["address", "directions", "street"],
    fields: [
      { name: "street", label: "Street address", kind: "text", autoComplete: "street-address" },
      { name: "city", label: "City", kind: "text", half: true, autoComplete: "address-level2" },
      {
        name: "region",
        label: "State / region",
        kind: "text",
        half: true,
        optional: true,
        autoComplete: "address-level1",
      },
      {
        name: "postalCode",
        label: "Postal code",
        kind: "text",
        half: true,
        optional: true,
        autoComplete: "postal-code",
      },
      { name: "country", label: "Country", kind: "text", half: true, optional: true, autoComplete: "country-name" },
    ],
    schema: z.object({
      street: required("Street address", 150),
      city: required("City", 60),
      region: optionalText(60),
      postalCode: optionalText(20),
      country: optionalText(60),
    }),
    defaults: { street: "", city: "", region: "", postalCode: "", country: "" },
    example: { street: "Charminar Rd", city: "Hyderabad", region: "Telangana", postalCode: "500002", country: "India" },
    encode: (v) =>
      encodeMapsSearch([v.street, v.city, v.region, v.postalCode, v.country].filter((s) => s && s.trim()).join(", ")),
    label: (v) => `address-${v.city}`,
  },

  // ------------------------------------------------ Events
  {
    id: "calendar",
    name: "Calendar event",
    description: "Add an event to a calendar",
    category: "events",
    icon: "calendar",
    output: "static",
    keywords: ["ical", "vevent", "calendar", "meeting", "invite"],
    fields: [
      { name: "title", label: "Event title", kind: "text" },
      ...EVENT_TIME_FIELDS,
      { name: "location", label: "Location", kind: "text", optional: true },
      { name: "description", label: "Description", kind: "textarea", optional: true, rows: 2, maxLength: 500 },
    ],
    schema: z
      .object({
        title: required("Event title", 100),
        ...eventTimeSchema,
        location: optionalText(150),
        description: optionalText(500),
      })
      .superRefine(refineEventTimes),
    defaults: {
      title: "",
      allDay: false,
      start: "",
      end: "",
      startDate: "",
      endDate: "",
      location: "",
      description: "",
    },
    example: {
      title: "Launch party",
      allDay: false,
      start: "2026-12-20T18:00",
      end: "2026-12-20T21:00",
      location: "Hyderabad",
    },
    encode: (v) => {
      const { allDay, start, end } = eventDates(v);
      return encodeVEvent({
        title: v.title,
        start: start!,
        end: end!,
        allDay,
        location: v.location,
        description: v.description,
      });
    },
    label: (v) => `event-${v.title}`,
  },
  {
    id: "event",
    name: "Event page",
    description: "Details, venue and add-to-calendar",
    category: "events",
    icon: "event",
    output: "hosted",
    keywords: ["event", "invitation", "wedding", "meetup", "conference"],
    fields: [
      { name: "title", label: "Event name", kind: "text" },
      ...EVENT_TIME_FIELDS,
      { name: "venue", label: "Venue", kind: "text", half: true, optional: true },
      { name: "address", label: "Address", kind: "text", half: true, optional: true },
      { name: "description", label: "About the event", kind: "textarea", optional: true, rows: 3, maxLength: 500 },
      { name: "url", label: "Event website or tickets", kind: "url", optional: true },
    ],
    schema: z
      .object({
        title: required("Event name", 100),
        ...eventTimeSchema,
        venue: optionalText(100),
        address: optionalText(200),
        description: optionalText(500),
        url: optionalWebUrl(),
      })
      .superRefine(refineEventTimes),
    defaults: {
      title: "",
      allDay: false,
      start: "",
      end: "",
      startDate: "",
      endDate: "",
      venue: "",
      address: "",
      description: "",
      url: "",
    },
    example: {
      title: "Design Meetup",
      allDay: false,
      start: "2026-12-20T18:00",
      end: "2026-12-20T21:00",
      venue: "T-Hub",
    },
    encode: (v) => {
      const { allDay, start, end } = eventDates(v);
      return hostedLink({
        t: "event",
        title: v.title,
        allDay: allDay || undefined,
        // All-day events keep plain calendar dates so they never shift across time zones.
        start: allDay ? v.startDate : start!.toISOString(),
        end: allDay ? v.endDate || undefined : end ? end.toISOString() : undefined,
        venue: v.venue,
        address: v.address,
        description: v.description,
        url: v.url ? url(v.url) : undefined,
      });
    },
    label: (v) => `event-${v.title}`,
  },
  linkType({
    id: "registration",
    name: "Registration",
    description: "Sign-up or RSVP link",
    category: "events",
    icon: "registration",
    urlLabel: "Registration link",
    placeholder: "lu.ma/… or forms.gle/…",
    example: "https://lu.ma/example",
    keywords: ["rsvp", "tickets", "signup", "register"],
  }),

  // ------------------------------------------------ Documents
  linkType({
    id: "pdf",
    name: "PDF",
    description: "Link to a PDF document",
    category: "documents",
    icon: "pdf",
    urlLabel: "PDF link",
    placeholder: "example.com/brochure.pdf",
    example: "https://example.com/brochure.pdf",
    help: "Host the PDF anywhere public (your site, Google Drive, Dropbox…) and paste its link.",
    keywords: ["pdf", "document", "brochure"],
  }),
  linkType({
    id: "cloud",
    name: "Cloud document",
    description: "Drive, Dropbox, OneDrive, Notion",
    category: "documents",
    icon: "cloud",
    urlLabel: "Shared document link",
    placeholder: "docs.google.com/…",
    example: "https://docs.google.com/document/d/example",
    help: "Check the share settings so people without an account can open it.",
    keywords: ["google drive", "docs", "dropbox", "onedrive", "notion", "sheets"],
  }),
  {
    id: "app",
    name: "App download",
    description: "One QR for App Store & Play Store",
    category: "documents",
    icon: "app",
    output: "hosted",
    keywords: ["app store", "play store", "android", "ios", "download"],
    fields: [
      { name: "name", label: "App name", kind: "text", half: true },
      { name: "tagline", label: "Tagline", kind: "text", half: true, optional: true },
      { name: "ios", label: "App Store link", kind: "url", optional: true, placeholder: "apps.apple.com/app/…" },
      {
        name: "android",
        label: "Google Play link",
        kind: "url",
        optional: true,
        placeholder: "play.google.com/store/apps/details?id=…",
      },
      { name: "web", label: "Website (fallback)", kind: "url", optional: true },
    ],
    schema: z
      .object({
        name: required("App name", 60),
        tagline: optionalText(140),
        ios: optionalWebUrl(),
        android: optionalWebUrl(),
        web: optionalWebUrl(),
      })
      .superRefine((v, ctx) => {
        if (isBlank(v.ios) && isBlank(v.android) && isBlank(v.web)) {
          ctx.addIssue({ code: "custom", path: ["ios"], message: "Add at least one store or website link." });
        }
      }),
    defaults: { name: "", tagline: "", ios: "", android: "", web: "" },
    example: {
      name: "Studio",
      ios: "https://apps.apple.com/app/id000000000",
      android: "https://play.google.com/store/apps/details?id=com.example",
    },
    encode: (v) =>
      hostedLink({
        t: "app",
        name: v.name,
        tagline: v.tagline,
        ios: v.ios ? url(v.ios) : undefined,
        android: v.android ? url(v.android) : undefined,
        web: v.web ? url(v.web) : undefined,
      }),
    label: (v) => `app-${v.name}`,
  },

  // ------------------------------------------------ General
  {
    id: "text",
    name: "Plain text",
    description: "Any text, shown on scan",
    category: "general",
    icon: "text",
    output: "static",
    keywords: ["text", "note", "message"],
    fields: [
      { name: "text", label: "Text", kind: "textarea", rows: 5, maxLength: 1500, placeholder: "Type anything…" },
    ],
    schema: z.object({ text: z.string().min(1, "Enter some text.").max(1500, "Up to 1500 characters.") }),
    defaults: { text: "" },
    example: { text: "Hello from QR Studio 👋" },
    encode: (v) => v.text,
    label: (v) => `text-${String(v.text).slice(0, 24)}`,
  },
  {
    id: "custom",
    name: "Custom URL",
    description: "Any link or app deep link",
    category: "general",
    icon: "custom",
    output: "static",
    keywords: ["deep link", "uri", "scheme", "custom"],
    fields: [
      {
        name: "uri",
        label: "URL",
        kind: "text",
        placeholder: "https://… or spotify:album:…",
        description: "Web links and app deep links are allowed. javascript:, data: and file: links are blocked.",
        autoComplete: "off",
      },
    ],
    schema: z.object({ uri: customUri() }),
    defaults: { uri: "" },
    example: { uri: "https://qr.saisanith.in" },
    encode: (v) =>
      /^[a-z][a-z0-9+.-]*:/i.test(v.uri.trim()) && !/^[a-z0-9.-]+:\d/i.test(v.uri.trim()) ? v.uri.trim() : url(v.uri),
    label: (v) => `link-${v.uri}`,
  },
];

export const TYPE_MAP: Record<string, QRTypeDef> = Object.fromEntries(QR_TYPES.map((t) => [t.id, t]));

export function getType(id: string): QRTypeDef {
  return TYPE_MAP[id] ?? TYPE_MAP.url;
}

export type EncodeResult =
  | { ok: true; payload: string; values: Values }
  | { ok: false; errors: Record<string, string> };

/** Validates raw form values and returns the encoded payload. */
export function encodeValues(type: QRTypeDef, raw: Values): EncodeResult {
  const parsed = type.schema.safeParse(raw);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".");
      if (!errors[key]) errors[key] = issue.message;
    }
    return { ok: false, errors };
  }
  return { ok: true, payload: type.encode(parsed.data), values: parsed.data };
}

export function fileLabel(type: QRTypeDef, values: Values): string {
  try {
    return slugify(type.label(values)) || type.id;
  } catch {
    return type.id;
  }
}

/** Types whose fields are all simple scalars can be generated in bulk from CSV. */
export function isBulkCapable(type: QRTypeDef): boolean {
  return type.fields.every((f) => f.kind !== "list");
}
