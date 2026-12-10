/**
 * Event themes: one JSON document per theme (see docs/event-themes-plan.md).
 *
 * Built-in themes live in packages/shared/themes/*.json and are synced into
 * the `event_themes` table; the API serves them from there. This module holds
 * the schema every theme must pass, plus helpers shared by the sync script,
 * the API and tests.
 */
import { z } from "zod";
import { BUILTIN_THEME_FILES } from "./generated/builtin-themes.js";

// ── Building blocks ────────────────────────────────────────────────────

const hex = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex colour like #1A2B3C");

/**
 * Fonts a theme may use. Each one is loaded by the web app (apps/web/app/fonts.ts);
 * adding a font means adding it there too.
 */
export const THEME_FONTS = [
  "fredoka",
  "nunito-sans",
  "playfair-display",
  "cormorant",
  "great-vibes",
  "dm-serif",
  "poppins",
  "inter",
  "space-grotesk",
  "bebas-neue",
  "pacifico",
  "lora",
] as const;
export type ThemeFont = (typeof THEME_FONTS)[number];

/** Collage frame styles the app can draw. */
export const THEME_FRAME_STYLES = [
  "band",
  "elegant",
  "filmstrip",
  "confetti",
  "neon",
  "magazine",
  "header",
] as const;
export type ThemeFrameStyle = (typeof THEME_FRAME_STYLES)[number];

/** Photo filters in the collage studio (apps/web/lib/collage.ts); a web test keeps them in step. */
export const THEME_COLLAGE_FILTERS = [
  "original",
  "vivid",
  "warm",
  "cool",
  "fade",
  "mono",
  "noir",
  "vintage",
  "golden",
  "dreamy",
  "film",
  "retro",
  "rose",
  "lush",
  "matte",
  "sunset",
  "frost",
  "silver",
] as const;

export const THEME_CATEGORIES = ["wedding", "party", "conference", "birthday", "other"] as const;

const colorsSchema = z
  .object({
    background: hex,
    surface: hex,
    soft: hex,
    foreground: hex,
    muted: hex,
    /** Hex, optionally with alpha (#RRGGBBAA) so dark themes can use translucent lines. */
    border: z.string().regex(/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/, "Use #RRGGBB or #RRGGBBAA"),
    accent: hex,
    accentForeground: hex,
  })
  .strict();

const opacity = z.number().min(0).max(1);

/** A soft radial glow; x/y place its centre (% of the page), size is its reach (%). */
const glowSpotSchema = z
  .object({
    color: hex,
    opacity,
    shape: z.enum(["circle", "ellipse"]).default("circle"),
    x: z.number().min(0).max(100),
    y: z.number().min(0).max(100),
    size: z.number().min(5).max(100),
  })
  .strict();

const backdropSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("none") }).strict(),
  z.object({ type: z.literal("glow"), spots: z.array(glowSpotSchema).min(1).max(4) }).strict(),
  z
    .object({
      type: z.literal("confetti"),
      dots: z.array(z.object({ color: hex, opacity }).strict()).min(1).max(6),
    })
    .strict(),
  z
    .object({
      type: z.literal("grid"),
      color: hex,
      opacity,
      /** Cell size in px. */
      size: z.number().int().min(8).max(128),
    })
    .strict(),
  z
    .object({
      type: z.literal("gradient"),
      /** Two colours, fading from the first to the second. */
      colors: z.array(hex).length(2),
      /** Direction in degrees (180 = top to bottom). */
      angle: z.number().int().min(0).max(360).default(180),
      opacity,
    })
    .strict(),
  z
    .object({
      type: z.literal("dots"),
      color: hex,
      opacity,
      /** Distance between dots in px. */
      size: z.number().int().min(8).max(96),
    })
    .strict(),
]);

const shapeSchema = z
  .object({
    /** Corner roundness of cards, tiles, inputs and dialogs. */
    radius: z.enum(["sharp", "soft", "round"]).optional(),
    /** Shape of the main buttons; leave out to keep each button's own shape. */
    buttons: z.enum(["pill", "rounded", "square"]).optional(),
  })
  .strict();

const gallerySchema = z
  .object({
    /** masonry: mixed heights; grid: even squares; polaroid: white-bordered prints. */
    layout: z.enum(["masonry", "grid", "polaroid"]).default("masonry"),
    gap: z.enum(["tight", "normal", "airy"]).default("normal"),
    /** Guest names and captions on the photos. */
    showNames: z.boolean().default(true),
  })
  .strict();

const cameraSchema = z
  .object({
    /** Colour of the camera's shutter button. */
    shutter: z.enum(["accent", "white"]).default("accent"),
  })
  .strict();

/** A frame drawn by the app in one of the built-in styles. */
const designFrameSchema = z
  .object({
    style: z.enum(THEME_FRAME_STYLES),
    /** Name shown under the thumbnail; defaults to the style's own name. */
    label: z.string().trim().min(1).max(24).optional(),
    /** Per-frame colour overrides (otherwise the theme's colours are used). */
    colors: z
      .object({ paper: hex.optional(), ink: hex.optional(), accent: hex.optional(), accentInk: hex.optional() })
      .strict()
      .optional(),
    /** Small extra line some frames print (e.g. the Cover frame's corner text). */
    tagline: z.string().trim().min(1).max(32).optional(),
  })
  .strict();

/**
 * Where a frame image lives: a file shipped with the web app
 * (apps/web/public/theme-frames/…) or one uploaded in admin (theme-assets/…).
 */
export const THEME_FRAME_IMAGE_SRC = /^(\/theme-frames\/[a-z0-9][a-z0-9-]*|theme-assets\/[a-z0-9-]+)\.png$/;

/** Collage sizes and their pixel dimensions (apps/web/lib/collage.ts). */
export const THEME_FRAME_SIZES = {
  story: { width: 1080, height: 1920 },
  post: { width: 1080, height: 1350 },
  square: { width: 1080, height: 1080 },
} as const;
export type ThemeFrameSize = keyof typeof THEME_FRAME_SIZES;

const fraction = z.number().min(0).max(1);

const frameImageSchema = z
  .object({
    src: z.string().regex(THEME_FRAME_IMAGE_SRC, "Use /theme-frames/<name>.png or an uploaded theme-assets/<id>.png"),
    /** Where the photos go, as fractions of the image (the transparent window). */
    area: z
      .object({ x: fraction, y: fraction, w: fraction.gt(0), h: fraction.gt(0) })
      .strict()
      .refine((a) => a.x + a.w <= 1.0001 && a.y + a.h <= 1.0001, "The photo area must fit inside the image"),
  })
  .strict();

/**
 * A frame made from a designed PNG (Canva, Figma…) with a transparent window
 * for the photos. One image per collage size; sizes without one don't offer it.
 */
const imageFrameSchema = z
  .object({
    style: z.literal("image"),
    label: z.string().trim().min(1).max(24),
    images: z
      .object({
        story: frameImageSchema.optional(),
        post: frameImageSchema.optional(),
        square: frameImageSchema.optional(),
      })
      .strict()
      .refine((images) => Boolean(images.story || images.post || images.square), "Add at least one image"),
    /** Fills the window behind the photos (spacing and empty cells). */
    background: hex.optional(),
    /** The event name (and date) printed over the image. */
    text: z
      .object({
        /** Vertical centre of the name, as a fraction of the height. */
        y: fraction,
        color: hex,
        /** Font size as a fraction of the height. */
        size: z.number().min(0.015).max(0.1),
        font: z.enum(["heading", "body"]).default("heading"),
        /** Print the date under the name. */
        date: z.boolean().default(true),
      })
      .strict()
      .optional(),
  })
  .strict();

const frameSchema = z.union([designFrameSchema, imageFrameSchema]);

const paletteSchema = z
  .object({
    mode: z.enum(["light", "dark"]),
    colors: colorsSchema,
    backdrop: backdropSchema,
  })
  .strict();

export const themeDefinitionSchema = z
  .object({
    $schema: z.string().optional(),
    id: z
      .string()
      .regex(/^[a-z][a-z0-9-]{1,39}$/, "Lowercase letters, numbers and dashes, starting with a letter"),
    version: z.number().int().min(1),
    name: z.string().trim().min(1).max(40),
    description: z.string().trim().min(1).max(160),
    /** "free" works on every plan; "paid" needs Premium/Pro (customization). */
    tier: z.enum(["free", "paid"]),
    suggestedFor: z.array(z.enum(THEME_CATEGORIES)).default([]),
    sortOrder: z.number().int().default(100),
    mode: z.enum(["light", "dark"]),
    fonts: z.object({ heading: z.enum(THEME_FONTS), body: z.enum(THEME_FONTS) }).strict(),
    colors: colorsSchema,
    backdrop: backdropSchema,
    /**
     * Optional alternative palette used when the organizer chose a light
     * album background (kept for the classic theme's older light/dark setting).
     */
    lightVariant: paletteSchema.optional(),
    shape: shapeSchema.optional(),
    gallery: gallerySchema.optional(),
    camera: cameraSchema.optional(),
    collage: z
      .object({
        /** Filter selected when a guest opens the collage studio. */
        defaultFilter: z.enum(THEME_COLLAGE_FILTERS).optional(),
        frames: z.array(frameSchema).min(1).max(8),
      })
      .strict(),
  })
  .strict();

export type ThemeDefinition = z.infer<typeof themeDefinitionSchema>;
export type ThemeColors = z.infer<typeof colorsSchema>;
export type ThemeBackdrop = z.infer<typeof backdropSchema>;
export type ThemeFrame = z.infer<typeof frameSchema>;
export type ThemeImageFrame = z.infer<typeof imageFrameSchema>;

/** Every frame image a theme refers to. */
export function themeFrameImageSources(theme: ThemeDefinition): string[] {
  const sources = new Set<string>();
  for (const frame of theme.collage.frames) {
    if (frame.style !== "image") continue;
    for (const image of Object.values(frame.images)) if (image) sources.add(image.src);
  }
  return [...sources];
}

// ── Contrast ───────────────────────────────────────────────────────────

function luminance(color: string) {
  const n = Number.parseInt(color.slice(1, 7), 16);
  const channel = (shift: number) => {
    const c = ((n >> shift) & 255) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(16) + 0.7152 * channel(8) + 0.0722 * channel(0);
}

/** WCAG contrast ratio between two #RRGGBB colours (1–21). */
export function contrastRatio(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Body text must reach WCAG AA; bold button labels may use the large-text level. */
export const MIN_TEXT_CONTRAST = 4.5;
export const MIN_BUTTON_CONTRAST = 3;

function contrastProblems(colors: ThemeColors, where: string) {
  const problems: string[] = [];
  const check = (fg: keyof ThemeColors, bg: keyof ThemeColors, min: number) => {
    const ratio = contrastRatio(colors[fg], colors[bg]);
    if (ratio < min) {
      problems.push(
        `${where}${fg} on ${bg} has contrast ${ratio.toFixed(2)}:1; it needs at least ${min}:1`
      );
    }
  };
  check("foreground", "background", MIN_TEXT_CONTRAST);
  check("foreground", "surface", MIN_TEXT_CONTRAST);
  check("accentForeground", "accent", MIN_BUTTON_CONTRAST);
  return problems;
}

export type ThemeValidation =
  | { ok: true; theme: ThemeDefinition }
  | { ok: false; errors: string[] };

/** Validates a theme: structure first, then readability rules. */
export function validateTheme(input: unknown): ThemeValidation {
  const parsed = themeDefinitionSchema.safeParse(input);
  if (!parsed.success) {
    const errors = parsed.error.issues.map((issue) => `${issue.path.join(".") || "theme"}: ${issue.message}`);
    // Report readability problems too, when the colours themselves are well formed.
    const raw = (input ?? {}) as { colors?: unknown; lightVariant?: { colors?: unknown } };
    const colors = colorsSchema.safeParse(raw.colors);
    if (colors.success) errors.push(...contrastProblems(colors.data, "colors."));
    const lightColors = colorsSchema.safeParse(raw.lightVariant?.colors);
    if (lightColors.success) errors.push(...contrastProblems(lightColors.data, "lightVariant.colors."));
    return { ok: false, errors };
  }
  const theme = parsed.data;
  const errors = contrastProblems(theme.colors, "colors.");
  if (theme.lightVariant) errors.push(...contrastProblems(theme.lightVariant.colors, "lightVariant.colors."));
  return errors.length ? { ok: false, errors } : { ok: true, theme };
}

// ── Built-in themes (JSON files) ───────────────────────────────────────

/** The theme every event falls back to. */
export const DEFAULT_THEME_ID = "classic";

/**
 * Validates every built-in theme (themes/*.json, bundled at build time).
 * Throws with all problems listed when any file is invalid, so a bad theme
 * can't ship.
 */
export function loadBuiltinThemes(files: Record<string, unknown> = BUILTIN_THEME_FILES): ThemeDefinition[] {
  const themes: ThemeDefinition[] = [];
  const problems: string[] = [];
  for (const [file, raw] of Object.entries(files)) {
    const result = validateTheme(raw);
    if (!result.ok) {
      problems.push(...result.errors.map((e) => `${file}: ${e}`));
      continue;
    }
    if (`${result.theme.id}.json` !== file) {
      problems.push(`${file}: the file name must match the id ("${result.theme.id}.json")`);
      continue;
    }
    themes.push(result.theme);
  }
  if (problems.length) throw new Error(`Invalid theme files:\n- ${problems.join("\n- ")}`);
  if (!themes.some((t) => t.id === DEFAULT_THEME_ID)) {
    throw new Error(`The built-in themes must include "${DEFAULT_THEME_ID}".`);
  }
  return themes.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}
