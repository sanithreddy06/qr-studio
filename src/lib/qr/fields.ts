import { z } from "zod";
import { isAllowedCustomUri, isHttpUrl, normalizeWebUrl } from "@/lib/security/url";

/** Declarative description of one form control. */
export type FieldKind =
  | "text"
  | "url"
  | "email"
  | "tel"
  | "textarea"
  | "select"
  | "switch"
  | "number"
  | "datetime"
  | "date"
  | "password"
  | "list";

export interface FieldOption {
  value: string;
  label: string;
}

export interface FieldDef {
  name: string;
  label: string;
  kind: FieldKind;
  placeholder?: string;
  description?: string;
  options?: FieldOption[];
  optional?: boolean;
  /** Half-width on larger screens. */
  half?: boolean;
  autoComplete?: string;
  inputMode?: "text" | "decimal" | "numeric" | "tel" | "email" | "url";
  rows?: number;
  maxLength?: number;
  /** For `list` fields. */
  itemFields?: FieldDef[];
  itemLabel?: string;
  minItems?: number;
  maxItems?: number;
  /** Only show when another field has a given value. */
  showWhen?: { field: string; equals: string | boolean | string[] };
}

// --------------------------------------------------------------- zod helpers

export const required = (label: string, max = 200) =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(1, `${label} is required.`)
    .max(max, `${label} must be ${max} characters or fewer.`);

export const optionalText = (max = 200) =>
  z.string().trim().max(max, `Must be ${max} characters or fewer.`).optional().or(z.literal(""));

export const webUrl = (label = "URL") =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(1, `${label} is required.`)
    .max(2048, "URLs must be 2048 characters or fewer.")
    .refine((v) => isHttpUrl(normalizeWebUrl(v)), "Enter a valid web address, like example.com.");

export const optionalWebUrl = () =>
  z
    .string()
    .trim()
    .max(2048, "URLs must be 2048 characters or fewer.")
    .refine((v) => v === "" || isHttpUrl(normalizeWebUrl(v)), "Enter a valid web address.")
    .optional();

export const customUri = () =>
  z
    .string()
    .trim()
    .min(1, "URL is required.")
    .max(2048, "URLs must be 2048 characters or fewer.")
    .refine(
      (v) => isAllowedCustomUri(v) || isHttpUrl(normalizeWebUrl(v)),
      "Enter a valid URL. Script, data and file URLs aren't allowed.",
    );

const PHONE = /^\+?[\d\s().-]{4,24}$/;
const phoneDigits = (v: string) => v.replace(/\D/g, "").length;

export const phone = (label = "Phone number") =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(1, `${label} is required.`)
    .refine(
      (v) => PHONE.test(v) && phoneDigits(v) >= 3 && phoneDigits(v) <= 15,
      "Enter a valid phone number, ideally with the country code (e.g. +91 98765 43210).",
    );

export const optionalPhone = () =>
  z
    .string()
    .trim()
    .refine(
      (v) => v === "" || (PHONE.test(v) && phoneDigits(v) >= 3 && phoneDigits(v) <= 15),
      "Enter a valid phone number.",
    )
    .optional();

export const internationalPhone = (label = "Phone number") =>
  phone(label).refine((v) => phoneDigits(v) >= 8, "Include the country code, e.g. +91 98765 43210.");

export const email = (label = "Email") =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(1, `${label} is required.`)
    .pipe(z.email("Enter a valid email address."));

export const optionalEmail = () =>
  z
    .string()
    .trim()
    .refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email address.")
    .optional();

export const dateTime = (label: string) =>
  z
    .string({ error: `${label} is required.` })
    .min(1, `${label} is required.`)
    .refine((v) => !Number.isNaN(new Date(v).getTime()), `Enter a valid ${label.toLowerCase()}.`);

export const bool = () => z.boolean().optional();

export const isBlank = (v: unknown) => v === undefined || v === null || String(v).trim() === "";
