import { z } from "zod";

export const DOT_STYLES = [
  { value: "square", label: "Square" },
  { value: "rounded", label: "Rounded" },
  { value: "extra-rounded", label: "Soft" },
  { value: "dots", label: "Dots" },
  { value: "classy", label: "Classy" },
  { value: "classy-rounded", label: "Classy round" },
] as const;

export const CORNER_SQUARE_STYLES = [
  { value: "square", label: "Square" },
  { value: "extra-rounded", label: "Rounded" },
  { value: "dot", label: "Circle" },
] as const;

export const CORNER_DOT_STYLES = [
  { value: "square", label: "Square" },
  { value: "dot", label: "Circle" },
] as const;

export const FRAME_STYLES = [
  { value: "none", label: "None" },
  { value: "border", label: "Border" },
  { value: "label-bottom", label: "Label below" },
  { value: "label-top", label: "Label above" },
  { value: "caption", label: "Caption" },
] as const;

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const designSchema = z.object({
  dotsType: z.enum(["square", "rounded", "extra-rounded", "dots", "classy", "classy-rounded"]),
  foreground: hex,
  gradient: z.object({
    enabled: z.boolean(),
    type: z.enum(["linear", "radial"]),
    rotation: z.number().min(0).max(360),
    from: hex,
    to: hex,
  }),
  cornerSquareType: z.enum(["square", "extra-rounded", "dot"]),
  cornerDotType: z.enum(["square", "dot"]),
  customCorners: z.boolean(),
  cornerSquareColor: hex,
  cornerDotColor: hex,
  background: hex,
  transparent: z.boolean(),
  errorCorrection: z.enum(["L", "M", "Q", "H"]),
  /** Quiet zone in modules. 4 is the ISO recommendation. */
  quietZone: z.number().int().min(0).max(10),
  logo: z
    .object({
      dataUrl: z.string().max(2_000_000),
      name: z.string().max(200),
      size: z.number().min(0.1).max(0.35),
      padding: z.number().min(0).max(20),
      clearBackground: z.boolean(),
      position: z.enum(["center", "bottom-right"]),
    })
    .nullable(),
  frame: z.object({
    style: z.enum(["none", "border", "label-bottom", "label-top", "caption"]),
    color: hex,
    text: z.string().max(40),
    textColor: hex,
    rounded: z.boolean(),
  }),
});

export type Design = z.infer<typeof designSchema>;
export type LogoSettings = NonNullable<Design["logo"]>;

export const DEFAULT_DESIGN: Design = {
  dotsType: "square",
  foreground: "#141413",
  gradient: { enabled: false, type: "linear", rotation: 45, from: "#141413", to: "#3d5a80" },
  cornerSquareType: "square",
  cornerDotType: "square",
  customCorners: false,
  cornerSquareColor: "#141413",
  cornerDotColor: "#141413",
  background: "#ffffff",
  transparent: false,
  errorCorrection: "M",
  quietZone: 4,
  logo: null,
  frame: { style: "none", color: "#141413", text: "SCAN ME", textColor: "#ffffff", rounded: true },
};

export interface DesignTemplate {
  id: string;
  name: string;
  design: Partial<Design>;
}

/** Built-in starting points. Each one is verified to decode in the test suite. */
export const TEMPLATES: DesignTemplate[] = [
  { id: "classic", name: "Classic", design: {} },
  {
    id: "soft",
    name: "Soft",
    design: { dotsType: "rounded", cornerSquareType: "extra-rounded", cornerDotType: "dot", foreground: "#1f2937" },
  },
  {
    id: "dots",
    name: "Dots",
    design: { dotsType: "dots", cornerSquareType: "extra-rounded", cornerDotType: "dot", foreground: "#141413" },
  },
  {
    id: "ink",
    name: "Ink",
    design: {
      dotsType: "classy-rounded",
      cornerSquareType: "extra-rounded",
      cornerDotType: "square",
      foreground: "#1e3a5f",
      customCorners: true,
      cornerSquareColor: "#0f172a",
      cornerDotColor: "#c2410c",
    },
  },
  {
    id: "ocean",
    name: "Ocean",
    design: {
      dotsType: "rounded",
      cornerSquareType: "extra-rounded",
      cornerDotType: "dot",
      gradient: { enabled: true, type: "linear", rotation: 135, from: "#0b3a6e", to: "#0f766e" },
    },
  },
  {
    id: "ember",
    name: "Ember",
    design: {
      dotsType: "extra-rounded",
      cornerSquareType: "extra-rounded",
      cornerDotType: "dot",
      gradient: { enabled: true, type: "linear", rotation: 45, from: "#7c2d12", to: "#be123c" },
      background: "#fffaf5",
    },
  },
  {
    id: "forest",
    name: "Forest",
    design: {
      dotsType: "classy",
      cornerSquareType: "square",
      cornerDotType: "square",
      foreground: "#14532d",
      background: "#f7faf5",
    },
  },
  {
    id: "badge",
    name: "Scan badge",
    design: {
      dotsType: "rounded",
      cornerSquareType: "extra-rounded",
      cornerDotType: "dot",
      foreground: "#141413",
      frame: { style: "label-bottom", color: "#141413", text: "SCAN ME", textColor: "#ffffff", rounded: true },
    },
  },
  {
    id: "night",
    name: "Night",
    design: {
      dotsType: "rounded",
      cornerSquareType: "extra-rounded",
      cornerDotType: "dot",
      foreground: "#141413",
      background: "#ffffff",
      frame: { style: "border", color: "#141413", text: "", textColor: "#ffffff", rounded: true },
    },
  },
];

export function applyTemplate(base: Design, template: DesignTemplate): Design {
  // Templates restyle the code but keep the user's logo and content-specific label text.
  const merged: Design = {
    ...DEFAULT_DESIGN,
    ...template.design,
    gradient: { ...DEFAULT_DESIGN.gradient, ...(template.design.gradient ?? {}) },
    frame: { ...DEFAULT_DESIGN.frame, ...(template.design.frame ?? {}) },
    logo: base.logo,
    errorCorrection: base.logo ? "H" : (template.design.errorCorrection ?? base.errorCorrection),
  };
  if (template.design.frame && base.frame.text && base.frame.text !== DEFAULT_DESIGN.frame.text) {
    merged.frame.text = base.frame.text;
  }
  return merged;
}

/** Fills in anything missing from older saved designs. */
export function normalizeDesign(input: unknown): Design {
  const candidate = (input ?? {}) as Partial<Design>;
  const merged = {
    ...DEFAULT_DESIGN,
    ...candidate,
    gradient: { ...DEFAULT_DESIGN.gradient, ...(candidate.gradient ?? {}) },
    frame: { ...DEFAULT_DESIGN.frame, ...(candidate.frame ?? {}) },
  };
  const parsed = designSchema.safeParse(merged);
  return parsed.success ? parsed.data : DEFAULT_DESIGN;
}

// ------------------------------------------------------------ colour maths

export function hexToRgb(hex: string): [number, number, number] {
  const v = hex.replace("#", "");
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

export interface ContrastReport {
  /** Lowest contrast between any foreground colour and the background. */
  ratio: number;
  /** Foreground lighter than background: many scanners can't read these. */
  inverted: boolean;
  level: "good" | "low" | "poor";
}

export function foregroundColors(d: Design): string[] {
  const colors = d.gradient.enabled ? [d.gradient.from, d.gradient.to] : [d.foreground];
  if (d.customCorners) colors.push(d.cornerSquareColor, d.cornerDotColor);
  return colors;
}

export function contrastReport(d: Design): ContrastReport {
  // A transparent code will most likely be placed on a light surface.
  const bg = d.transparent ? "#ffffff" : d.background;
  const fgs = foregroundColors(d);
  const ratio = Math.min(...fgs.map((c) => contrastRatio(c, bg)));
  const inverted = fgs.some((c) => relativeLuminance(c) > relativeLuminance(bg));
  const level = ratio >= 4 && !inverted ? "good" : ratio >= 2.5 ? "low" : "poor";
  return { ratio, inverted, level };
}
