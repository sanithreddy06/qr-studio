import { z } from "zod";
import { isHttpUrl } from "@/lib/security/url";

/**
 * Schemas used when *rendering* a hosted page. The page content arrives
 * from an untrusted URL, so every field is length-limited and every link
 * must be a plain http(s) URL before it is ever put in an href.
 */
const text = (max: number) => z.string().max(max).optional();
const link = z
  .string()
  .max(2048)
  .refine((v) => isHttpUrl(v), "Invalid link")
  .optional();

export const linksDocSchema = z.object({
  t: z.literal("links"),
  title: z.string().min(1).max(80),
  bio: text(200),
  links: z
    .array(z.object({ label: z.string().min(1).max(60), url: link.unwrap() }))
    .min(1)
    .max(12),
});

export const cardDocSchema = z.object({
  t: z.literal("card"),
  name: z.string().min(1).max(80),
  title: text(80),
  company: text(80),
  email: z.email().max(254).optional(),
  phone: text(32),
  website: link,
  linkedin: link,
});

export const menuDocSchema = z.object({
  t: z.literal("menu"),
  name: z.string().min(1).max(80),
  note: text(200),
  currency: text(4),
  items: z
    .array(
      z.object({
        section: text(40),
        name: z.string().min(1).max(60),
        price: text(12),
        description: text(120),
      }),
    )
    .min(1)
    .max(40),
  url: link,
});

export const productDocSchema = z.object({
  t: z.literal("product"),
  name: z.string().min(1).max(80),
  brand: text(60),
  price: text(24),
  description: text(400),
  specs: z
    .array(z.object({ k: z.string().max(30), v: z.string().max(80) }))
    .max(12)
    .optional(),
  sku: text(40),
  url: link,
});

export const eventDocSchema = z.object({
  t: z.literal("event"),
  title: z.string().min(1).max(100),
  start: z.string().max(40),
  end: z.string().max(40).optional(),
  allDay: z.boolean().optional(),
  venue: text(100),
  address: text(200),
  description: text(500),
  url: link,
});

export const appDocSchema = z.object({
  t: z.literal("app"),
  name: z.string().min(1).max(60),
  tagline: text(140),
  ios: link,
  android: link,
  web: link,
});

export const hostedDocumentSchema = z.discriminatedUnion("t", [
  linksDocSchema,
  cardDocSchema,
  menuDocSchema,
  productDocSchema,
  eventDocSchema,
  appDocSchema,
]);

export type HostedDocument = z.infer<typeof hostedDocumentSchema>;
export type LinksDoc = z.infer<typeof linksDocSchema>;
export type CardDoc = z.infer<typeof cardDocSchema>;
export type MenuDoc = z.infer<typeof menuDocSchema>;
export type ProductDoc = z.infer<typeof productDocSchema>;
export type EventDoc = z.infer<typeof eventDocSchema>;
export type AppDoc = z.infer<typeof appDocSchema>;
