/**
 * Event themes on the web side. Themes are JSON documents served by the API
 * (packages/shared/themes/*.json, synced into the database). This module
 * turns a theme into the `EventTemplate` the guest page and collage studio
 * use: colours, heading font, backdrop CSS and the frames on offer.
 *
 * The theme types mirror themeDefinitionSchema in @app/shared/themes; the web
 * app doesn't import that package, so keep both in step.
 */
import type { CSSProperties } from "react";
import type { FrameDesignId, FramePalette } from "@/lib/collage-frames";

// ── Theme JSON (as served by the API) ─────────────────────────────────

/** Keys of the fonts in app/fonts.ts (THEME_FONTS in @app/shared/themes). */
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

export type ThemeBackdrop =
  | { type: "none" }
  | {
      type: "glow";
      spots: { color: string; opacity: number; shape?: "circle" | "ellipse"; x: number; y: number; size: number }[];
    }
  | { type: "confetti"; dots: { color: string; opacity: number }[] }
  | { type: "grid"; color: string; opacity: number; size: number }
  | { type: "gradient"; colors: string[]; angle?: number; opacity: number }
  | { type: "dots"; color: string; opacity: number; size: number };

export type GalleryLayout = "masonry" | "grid" | "polaroid";
export type GalleryGap = "tight" | "normal" | "airy";

export type ThemeDesignFrame = {
  style: FrameDesignId;
  label?: string;
  colors?: { paper?: string; ink?: string; accent?: string; accentInk?: string };
  tagline?: string;
};

/** Where the photos go in a frame image, as fractions of the image. */
export type FrameImageArea = { x: number; y: number; w: number; h: number };

export type ImageFrameText = {
  y: number;
  color: string;
  size: number;
  font?: "heading" | "body";
  date?: boolean;
};

/** A frame made from an uploaded or bundled PNG with a transparent photo window. */
export type ThemeImageFrame = {
  style: "image";
  label: string;
  images: Partial<Record<CollageSizeKey, { src: string; area: FrameImageArea }>>;
  background?: string;
  text?: ImageFrameText;
};

export type ThemeFrame = ThemeDesignFrame | ThemeImageFrame;

export type CollageSizeKey = "story" | "post" | "square";

export type ThemeDefinition = {
  id: string;
  version: number;
  name: string;
  description: string;
  tier: "free" | "paid";
  suggestedFor?: string[];
  sortOrder?: number;
  mode: "light" | "dark";
  fonts: { heading: ThemeFont; body: ThemeFont };
  colors: TemplateColors;
  backdrop: ThemeBackdrop;
  lightVariant?: { mode: "light" | "dark"; colors: TemplateColors; backdrop: ThemeBackdrop };
  shape?: { radius?: "sharp" | "soft" | "round"; buttons?: "pill" | "rounded" | "square" };
  gallery?: { layout?: GalleryLayout; gap?: GalleryGap; showNames?: boolean };
  camera?: { shutter?: "accent" | "white" };
  collage: { defaultFilter?: string; frames: ThemeFrame[] };
};

// ── What the UI uses ───────────────────────────────────────────────────

const isThemeFont = (value: unknown): value is ThemeFont =>
  typeof value === "string" && (THEME_FONTS as readonly string[]).includes(value);

export type FrameOptions = Pick<ThemeDesignFrame, "label" | "colors" | "tagline">;

/** An image frame ready to draw: its images resolved to URLs the browser can load. */
export type TemplateImageFrame = {
  /** The collage frame style id: "image:<index>". */
  key: `image:${number}`;
  label: string;
  images: Partial<Record<CollageSizeKey, { url: string; area: FrameImageArea }>>;
  background?: string;
  text?: ImageFrameText;
};

/** Theme frame image sources mapped to loadable URLs (signed storage links). */
export type ThemeImageUrls = Record<string, string>;

/** The URL to load a frame image from: bundled files as they are, uploads via the map. */
export function frameImageUrl(src: string, urls?: ThemeImageUrls | null) {
  if (src.startsWith("/")) return src;
  return urls?.[src] ?? null;
}

export type EventTemplate = {
  id: string;
  name: string;
  description: string;
  tier: "free" | "paid";
  mode: "light" | "dark";
  headingFont: ThemeFont;
  bodyFont: ThemeFont;
  colors: TemplateColors;
  /** CSS background-image layered over the page background. */
  backdrop?: string;
  /** Themed collage frames offered to guests, best first. */
  frames: FrameDesignId[];
  /** Designed-image frames (PNG with a transparent window), in theme order. */
  imageFrames: TemplateImageFrame[];
  /** Every themed frame (designs and image frames) in the theme's order. */
  frameOrder: (FrameDesignId | TemplateImageFrame["key"])[];
  /** Per-frame label, colours and tagline from the theme. */
  frameOptions: Partial<Record<FrameDesignId, FrameOptions>>;
  /** Value for the --radius token (cards, tiles, inputs, dialogs). */
  radius: string;
  /** Shape of the main buttons; null keeps each button's own shape. */
  buttons: "pill" | "rounded" | "square" | null;
  gallery: { layout: GalleryLayout; gap: GalleryGap; showNames: boolean };
  shutter: "accent" | "white";
  /** Collage filter selected when the studio opens. */
  defaultFilter: string;
};

const RADIUS = { sharp: "0.3rem", soft: "0.625rem", round: "1rem" } as const;

/**
 * The default theme, bundled so the page has something to show before the
 * API answers. Must match packages/shared/themes/classic.json (a test checks).
 */
export const CLASSIC_THEME: ThemeDefinition = {
  id: "classic",
  version: 1,
  name: "Snap2Snap",
  description: "Bold purple and lime. Fits any event.",
  tier: "free",
  suggestedFor: ["other"],
  sortOrder: 0,
  mode: "dark",
  fonts: { heading: "fredoka", body: "nunito-sans" },
  colors: {
    background: "#0B0913",
    surface: "#14111F",
    soft: "#1E1930",
    foreground: "#FFFFFF",
    muted: "#A9A3B8",
    border: "#FFFFFF1A",
    accent: "#C2F22C",
    accentForeground: "#101010",
  },
  backdrop: {
    type: "glow",
    spots: [{ color: "#642AEE", opacity: 0.28, shape: "ellipse", x: 50, y: 0, size: 60 }],
  },
  lightVariant: {
    mode: "light",
    colors: {
      background: "#FFFFFF",
      surface: "#F7F5F0",
      soft: "#EFEBFF",
      foreground: "#101010",
      muted: "#5A5A5A",
      border: "#1010101F",
      accent: "#642AEE",
      accentForeground: "#FFFFFF",
    },
    backdrop: { type: "none" },
  },
  collage: { frames: [{ style: "band" }, { style: "magazine" }, { style: "filmstrip" }] },
};

function rgba(hex: string, opacity: number) {
  const n = Number.parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${opacity})`;
}

/** Where confetti dot layers sit, and their tile size (px). */
const CONFETTI_LAYOUT: [string, number][] = [
  ["0 0", 120],
  ["40px 60px", 140],
  ["80px 20px", 160],
  ["20px 100px", 130],
  ["100px 80px", 150],
  ["60px 120px", 170],
];

/** CSS background layers for a theme backdrop; undefined for none. */
export function backdropCss(backdrop: ThemeBackdrop): string | undefined {
  switch (backdrop.type) {
    case "glow":
      return backdrop.spots
        .map(
          (spot) =>
            `radial-gradient(${spot.shape ?? "circle"} at ${spot.x}% ${spot.y}%, ${rgba(spot.color, spot.opacity)}, transparent ${spot.size}%)`
        )
        .join(", ");
    case "confetti":
      return backdrop.dots
        .map((dot, i) => {
          const [position, size] = CONFETTI_LAYOUT[i % CONFETTI_LAYOUT.length];
          return `radial-gradient(circle, ${rgba(dot.color, dot.opacity)} 0 3px, transparent 4px) ${position} / ${size}px ${size}px`;
        })
        .join(", ");
    case "gradient": {
      const [from, to] = backdrop.colors;
      return `linear-gradient(${backdrop.angle ?? 180}deg, ${rgba(from, backdrop.opacity)}, ${rgba(to ?? from, backdrop.opacity)})`;
    }
    case "dots":
      return `radial-gradient(circle, ${rgba(backdrop.color, backdrop.opacity)} 0 1.5px, transparent 2px) 0 0 / ${backdrop.size}px ${backdrop.size}px`;
    case "grid": {
      const line = rgba(backdrop.color, backdrop.opacity);
      const tile = `0 0 / ${backdrop.size}px ${backdrop.size}px`;
      return `linear-gradient(${line} 1px, transparent 1px) ${tile}, linear-gradient(90deg, ${line} 1px, transparent 1px) ${tile}`;
    }
    default:
      return undefined;
  }
}

/**
 * The template for a theme. A theme with a light variant (the default theme)
 * keeps honouring the older light/dark album setting, so existing events look
 * the same as before.
 */
export function themeToTemplate(
  theme: ThemeDefinition | null | undefined,
  backgroundVariant?: string | null,
  imageUrls?: ThemeImageUrls | null
): EventTemplate {
  const t = theme ?? CLASSIC_THEME;
  const palette = backgroundVariant === "light" && t.lightVariant ? t.lightVariant : t;
  const frameOptions: EventTemplate["frameOptions"] = {};
  const designFrames: FrameDesignId[] = [];
  const imageFrames: TemplateImageFrame[] = [];
  const frameOrder: EventTemplate["frameOrder"] = [];
  for (const frame of t.collage.frames) {
    if (frame.style === "image") {
      const images: TemplateImageFrame["images"] = {};
      for (const [size, image] of Object.entries(frame.images) as [CollageSizeKey, { src: string; area: FrameImageArea }][]) {
        const url = image ? frameImageUrl(image.src, imageUrls) : null;
        if (url) images[size] = { url, area: image.area };
      }
      // A frame whose images can't be loaded isn't offered.
      if (!Object.keys(images).length) continue;
      frameOrder.push(`image:${imageFrames.length}`);
      imageFrames.push({
        key: `image:${imageFrames.length}`,
        label: frame.label,
        images,
        background: frame.background,
        text: frame.text,
      });
      continue;
    }
    const { style, ...options } = frame;
    if (!designFrames.includes(style)) {
      designFrames.push(style);
      frameOrder.push(style);
    }
    frameOptions[style] = options;
  }
  return {
    id: t.id,
    name: t.name,
    description: t.description,
    tier: t.tier,
    mode: palette.mode,
    headingFont: isThemeFont(t.fonts.heading) ? t.fonts.heading : "fredoka",
    bodyFont: isThemeFont(t.fonts.body) ? t.fonts.body : "nunito-sans",
    colors: palette.colors,
    backdrop: backdropCss(palette.backdrop),
    frames: designFrames,
    imageFrames,
    frameOrder,
    frameOptions,
    radius: RADIUS[t.shape?.radius ?? "soft"] ?? RADIUS.soft,
    buttons: t.shape?.buttons ?? null,
    gallery: {
      layout: t.gallery?.layout ?? "masonry",
      gap: t.gallery?.gap ?? "normal",
      showNames: t.gallery?.showNames ?? true,
    },
    shutter: t.camera?.shutter ?? "accent",
    defaultFilter: t.collage.defaultFilter ?? "original",
  };
}

/** Colours a themed frame is drawn with: the theme's, plus the frame's own overrides. */
export function framePaletteFor(template: EventTemplate, id: FrameDesignId): FramePalette {
  const overrides = template.frameOptions[id]?.colors ?? {};
  return {
    paper: overrides.paper ?? template.colors.background,
    ink: overrides.ink ?? template.colors.foreground,
    accent: overrides.accent ?? template.colors.accent,
    accentInk: overrides.accentInk ?? template.colors.accentForeground,
    muted: template.colors.muted,
  };
}

/** CSS variable holding a theme font's family (declared in app/fonts.ts). */
export function templateFontVar(font: ThemeFont) {
  return `var(--ff-${font})`;
}

/**
 * Design-token overrides for a template: shadcn colour tokens, fonts and
 * corner radius, so every component on the guest page follows the template.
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
    "--radius": template.radius,
    "--font-heading": templateFontVar(template.headingFont),
    "--font-body": templateFontVar(template.bodyFont),
  };
}

/**
 * Data attributes for <html> that switch the themed CSS rules in globals.css
 * (button shape, camera shutter, no faux bold for single-weight fonts).
 */
export function templateDataAttributes(template: EventTemplate): Record<string, string> {
  return {
    "data-guest-theme": template.id,
    "data-guest-shutter": template.shutter,
    ...(template.buttons ? { "data-guest-buttons": template.buttons } : {}),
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
    fontFamily: "var(--font-body), sans-serif",
    colorScheme: template.mode,
  };
}

/**
 * The theme to preselect for an event category: the first theme (in display
 * order) that lists the category in `suggestedFor`, else the default theme.
 */
export function suggestedThemeId(themes: ThemeDefinition[], category: string | null | undefined) {
  const key = category || "other";
  return themes.find((theme) => theme.suggestedFor?.includes(key))?.id ?? CLASSIC_THEME.id;
}
