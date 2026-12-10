/**
 * Event design templates. The organizer picks one per event; it styles the
 * guest page (colours, heading font, backdrop) and decides which themed frames
 * guests get in the collage studio.
 *
 * The ids must match EVENT_TEMPLATE_IDS in @app/shared/validators.
 */
import type { CSSProperties } from "react";
import type { FrameDesignId } from "@/lib/collage-frames";

export const EVENT_TEMPLATE_IDS = [
  "classic",
  "elegant",
  "party",
  "birthday",
  "minimal",
  "corporate",
] as const;

export type EventTemplateId = (typeof EVENT_TEMPLATE_IDS)[number];

/** Which of the root layout's next/font families a template uses for headings. */
export type TemplateFont = "heading" | "body" | "display" | "script";

export type TemplateColors = {
  /** Page background. */
  background: string;
  /** Cards, dialogs, tiles. */
  surface: string;
  /** Muted fills (chips, soft boxes). */
  soft: string;
  foreground: string;
  muted: string;
  border: string;
  /** Main buttons and highlights. */
  accent: string;
  /** Text on `accent`. */
  accentForeground: string;
};

export type EventTemplate = {
  id: EventTemplateId;
  name: string;
  description: string;
  mode: "light" | "dark";
  headingFont: TemplateFont;
  colors: TemplateColors;
  /** CSS background-image layered over the page background. */
  backdrop?: string;
  /** Themed collage frames offered to guests, best first. */
  frames: FrameDesignId[];
};

const CLASSIC_DARK: TemplateColors = {
  background: "#0B0913",
  surface: "#14111F",
  soft: "#1E1930",
  foreground: "#FFFFFF",
  muted: "#A9A3B8",
  border: "rgba(255,255,255,0.10)",
  accent: "#C2F22C",
  accentForeground: "#101010",
};

const CLASSIC_LIGHT: TemplateColors = {
  background: "#FFFFFF",
  surface: "#F7F5F0",
  soft: "#EFEBFF",
  foreground: "#101010",
  muted: "#5A5A5A",
  border: "rgba(16,16,16,0.12)",
  accent: "#642AEE",
  accentForeground: "#FFFFFF",
};

export const EVENT_TEMPLATES: EventTemplate[] = [
  {
    id: "classic",
    name: "Snap2Snap",
    description: "Bold purple and lime. Fits any event.",
    mode: "dark",
    headingFont: "heading",
    colors: CLASSIC_DARK,
    backdrop: "radial-gradient(ellipse at top, rgba(100,42,238,0.28), transparent 60%)",
    frames: ["band", "magazine", "filmstrip"],
  },
  {
    id: "elegant",
    name: "Elegant",
    description: "Ivory, gold and serif type for weddings and formal dinners.",
    mode: "light",
    headingFont: "display",
    colors: {
      background: "#FBF7F0",
      surface: "#FFFFFF",
      soft: "#F3ECDF",
      foreground: "#2B2420",
      muted: "#7A6E63",
      border: "#E6DCCB",
      accent: "#8C6A35",
      accentForeground: "#FFFFFF",
    },
    backdrop:
      "radial-gradient(circle at 0% 0%, rgba(176,141,87,0.18), transparent 38%), radial-gradient(circle at 100% 0%, rgba(176,141,87,0.14), transparent 34%)",
    frames: ["elegant", "band", "magazine"],
  },
  {
    id: "party",
    name: "Neon Party",
    description: "Dark with hot pink and cyan glow for nights out.",
    mode: "dark",
    headingFont: "heading",
    colors: {
      background: "#0A0612",
      surface: "#150C24",
      soft: "#22143A",
      foreground: "#FFFFFF",
      muted: "#B9A8D6",
      border: "rgba(255,255,255,0.12)",
      accent: "#FF3D9A",
      accentForeground: "#16001A",
    },
    backdrop:
      "radial-gradient(circle at 0% 0%, rgba(255,61,154,0.30), transparent 40%), radial-gradient(circle at 100% 30%, rgba(34,211,238,0.22), transparent 40%)",
    frames: ["neon", "filmstrip", "band"],
  },
  {
    id: "birthday",
    name: "Confetti",
    description: "Warm, playful colours with confetti for birthdays.",
    mode: "light",
    headingFont: "heading",
    colors: {
      background: "#FFF8EE",
      surface: "#FFFFFF",
      soft: "#FFEBDD",
      foreground: "#2A1E1A",
      muted: "#7B655B",
      border: "#F2D9C8",
      accent: "#D93A2F",
      accentForeground: "#FFFFFF",
    },
    backdrop: [
      "radial-gradient(circle, rgba(255,90,78,0.35) 0 3px, transparent 4px) 0 0 / 120px 120px",
      "radial-gradient(circle, rgba(255,196,0,0.40) 0 3px, transparent 4px) 40px 60px / 140px 140px",
      "radial-gradient(circle, rgba(56,189,248,0.35) 0 3px, transparent 4px) 80px 20px / 160px 160px",
    ].join(", "),
    frames: ["confetti", "band", "magazine"],
  },
  {
    id: "minimal",
    name: "Minimal",
    description: "Clean black and white that lets the photos speak.",
    mode: "light",
    headingFont: "body",
    colors: {
      background: "#FFFFFF",
      surface: "#FAFAFA",
      soft: "#F2F2F2",
      foreground: "#111111",
      muted: "#6B6B6B",
      border: "#E5E5E5",
      accent: "#111111",
      accentForeground: "#FFFFFF",
    },
    frames: ["band", "magazine", "filmstrip"],
  },
  {
    id: "corporate",
    name: "Professional",
    description: "Calm navy and blue for conferences and company events.",
    mode: "light",
    headingFont: "body",
    colors: {
      background: "#F5F7FB",
      surface: "#FFFFFF",
      soft: "#E9EEF7",
      foreground: "#0E1B33",
      muted: "#5B6B84",
      border: "#D9E1EE",
      accent: "#1F5EFF",
      accentForeground: "#FFFFFF",
    },
    backdrop:
      "linear-gradient(rgba(14,27,51,0.035) 1px, transparent 1px) 0 0 / 32px 32px, linear-gradient(90deg, rgba(14,27,51,0.035) 1px, transparent 1px) 0 0 / 32px 32px",
    frames: ["header", "band", "magazine"],
  },
];

export function isEventTemplateId(value: unknown): value is EventTemplateId {
  return typeof value === "string" && (EVENT_TEMPLATE_IDS as readonly string[]).includes(value);
}

/**
 * The template for an event. The classic template keeps honouring the older
 * light/dark album setting, so existing events look the same as before.
 */
export function eventTemplate(id: unknown, backgroundVariant?: string | null): EventTemplate {
  const template = EVENT_TEMPLATES.find((t) => t.id === id) ?? EVENT_TEMPLATES[0];
  if (template.id === "classic" && backgroundVariant === "light") {
    return { ...template, mode: "light", colors: CLASSIC_LIGHT, backdrop: undefined };
  }
  return template;
}

const CATEGORY_TEMPLATES: Record<string, EventTemplateId> = {
  wedding: "elegant",
  party: "party",
  birthday: "birthday",
  conference: "corporate",
  other: "classic",
};

/** A sensible starting template for an event category. */
export function templateForCategory(category: string | null | undefined): EventTemplateId {
  return CATEGORY_TEMPLATES[category ?? "other"] ?? "classic";
}

/** CSS variable holding the font family of a template font. */
export function templateFontVar(font: TemplateFont) {
  return `var(--font-${font})`;
}

/**
 * Design-token overrides for a template: shadcn colour tokens plus the
 * heading font, so every component on the guest page follows the template.
 */
export function templateCssVars(template: EventTemplate): Record<string, string> {
  const c = template.colors;
  return {
    "--background": c.background,
    "--foreground": c.foreground,
    "--card": c.surface,
    "--card-foreground": c.foreground,
    "--popover": c.surface,
    "--popover-foreground": c.foreground,
    "--primary": c.accent,
    "--primary-foreground": c.accentForeground,
    "--secondary": c.soft,
    "--secondary-foreground": c.foreground,
    "--muted": c.soft,
    "--muted-foreground": c.muted,
    "--accent": c.soft,
    "--accent-foreground": c.foreground,
    "--border": c.border,
    "--input": c.border,
    "--ring": c.accent,
    // "heading" is already the default; pointing the variable at itself would
    // be a cycle and drop the font.
    ...(template.headingFont !== "heading"
      ? { "--font-heading": templateFontVar(template.headingFont) }
      : {}),
  };
}

/** Inline style for the guest page wrapper. */
export function templatePageStyle(template: EventTemplate): CSSProperties {
  return {
    ...(templateCssVars(template) as CSSProperties),
    background: template.backdrop
      ? `${template.backdrop}, ${template.colors.background}`
      : template.colors.background,
    color: template.colors.foreground,
    colorScheme: template.mode,
  };
}
