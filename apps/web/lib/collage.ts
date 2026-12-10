import { frameInsets, isFrameDesign, type FrameDesignId } from "@/lib/collage-frames";

/**
 * Pure building blocks of the guest collage studio: layouts, sizes, filters
 * and the geometry shared by the on-screen preview and the exported image.
 * Nothing here touches the DOM, so it is unit-tested directly.
 */

// ── Canvas sizes ───────────────────────────────────────────────────────

export type CollageSizeId = "story" | "post" | "square";

export type CollageSize = {
  id: CollageSizeId;
  label: string;
  hint: string;
  width: number;
  height: number;
};

export const COLLAGE_SIZES: CollageSize[] = [
  { id: "story", label: "Story", hint: "9:16", width: 1080, height: 1920 },
  { id: "post", label: "Post", hint: "4:5", width: 1080, height: 1350 },
  { id: "square", label: "Square", hint: "1:1", width: 1080, height: 1080 },
];

export function collageSize(id: CollageSizeId) {
  return COLLAGE_SIZES.find((size) => size.id === id) ?? COLLAGE_SIZES[0];
}

// ── Layouts ────────────────────────────────────────────────────────────

/** A cell in unit coordinates: 0..1 of the photo area. */
export type UnitRect = { x: number; y: number; w: number; h: number };

export type CollageLayout = {
  id: string;
  label: string;
  cells: UnitRect[];
};

const third = 1 / 3;

export const COLLAGE_LAYOUTS: CollageLayout[] = [
  { id: "single", label: "Single", cells: [{ x: 0, y: 0, w: 1, h: 1 }] },
  {
    id: "split-rows",
    label: "2 rows",
    cells: [
      { x: 0, y: 0, w: 1, h: 0.5 },
      { x: 0, y: 0.5, w: 1, h: 0.5 },
    ],
  },
  {
    id: "split-cols",
    label: "2 columns",
    cells: [
      { x: 0, y: 0, w: 0.5, h: 1 },
      { x: 0.5, y: 0, w: 0.5, h: 1 },
    ],
  },
  {
    id: "three-rows",
    label: "3 rows",
    cells: [
      { x: 0, y: 0, w: 1, h: third },
      { x: 0, y: third, w: 1, h: third },
      { x: 0, y: 2 * third, w: 1, h: third },
    ],
  },
  {
    id: "big-left",
    label: "1 + 2",
    cells: [
      { x: 0, y: 0, w: 0.5, h: 1 },
      { x: 0.5, y: 0, w: 0.5, h: 0.5 },
      { x: 0.5, y: 0.5, w: 0.5, h: 0.5 },
    ],
  },
  {
    id: "big-top",
    label: "1 over 2",
    cells: [
      { x: 0, y: 0, w: 1, h: 0.6 },
      { x: 0, y: 0.6, w: 0.5, h: 0.4 },
      { x: 0.5, y: 0.6, w: 0.5, h: 0.4 },
    ],
  },
  {
    id: "grid-4",
    label: "4 grid",
    cells: [
      { x: 0, y: 0, w: 0.5, h: 0.5 },
      { x: 0.5, y: 0, w: 0.5, h: 0.5 },
      { x: 0, y: 0.5, w: 0.5, h: 0.5 },
      { x: 0.5, y: 0.5, w: 0.5, h: 0.5 },
    ],
  },
  {
    id: "hero-3",
    label: "1 over 3",
    cells: [
      { x: 0, y: 0, w: 1, h: 0.62 },
      { x: 0, y: 0.62, w: third, h: 0.38 },
      { x: third, y: 0.62, w: third, h: 0.38 },
      { x: 2 * third, y: 0.62, w: third, h: 0.38 },
    ],
  },
  {
    id: "grid-6",
    label: "6 grid",
    cells: [
      { x: 0, y: 0, w: 0.5, h: third },
      { x: 0.5, y: 0, w: 0.5, h: third },
      { x: 0, y: third, w: 0.5, h: third },
      { x: 0.5, y: third, w: 0.5, h: third },
      { x: 0, y: 2 * third, w: 0.5, h: third },
      { x: 0.5, y: 2 * third, w: 0.5, h: third },
    ],
  },
];

export function collageLayout(id: string) {
  return COLLAGE_LAYOUTS.find((layout) => layout.id === id) ?? COLLAGE_LAYOUTS[0];
}

/** Largest number of photos any layout holds. */
export const MAX_COLLAGE_PHOTOS = Math.max(...COLLAGE_LAYOUTS.map((l) => l.cells.length));

// ── Frame styles ───────────────────────────────────────────────────────

/**
 * Built-in styles, the organizer's uploaded frame ("event"), a themed design,
 * or one of the theme's image frames ("image:<index>").
 */
export type FrameStyle = "clean" | "polaroid" | "event" | FrameDesignId | `image:${number}`;

export const isImageFrameStyle = (style: FrameStyle): style is `image:${number}` => style.startsWith("image:");

/** Index into the template's image frames, or -1. */
export const imageFrameIndex = (style: FrameStyle) => (isImageFrameStyle(style) ? Number(style.slice(6)) : -1);

export const BACKGROUND_SWATCHES = [
  "#ffffff",
  "#0b0913",
  "#f5efe6",
  "#c6f432",
  "#f9c6d3",
  "#bcd7ff",
  "#7c5cff",
];

/** Height of the polaroid caption strip, as a share of the canvas height. */
export const POLAROID_FOOTER = 0.13;

export type CollageGeometryInput = {
  width: number;
  height: number;
  layout: CollageLayout;
  /** Gap between photos and around the edge, in canvas pixels. */
  spacing: number;
  frameStyle: FrameStyle;
  /** The photo window of an image frame, as fractions of the canvas. */
  imageArea?: { x: number; y: number; w: number; h: number } | null;
};

export type PixelRect = { x: number; y: number; w: number; h: number };

/** The area photos are laid out in (the canvas minus any polaroid strip). */
export function photoArea({ width, height, spacing, frameStyle, imageArea }: CollageGeometryInput): PixelRect {
  if (isImageFrameStyle(frameStyle) && imageArea) {
    // The photos fill the window, with the border slider as an inner margin.
    const x = imageArea.x * width + spacing;
    const y = imageArea.y * height + spacing;
    return {
      x,
      y,
      w: Math.max(1, imageArea.w * width - spacing * 2),
      h: Math.max(1, imageArea.h * height - spacing * 2),
    };
  }
  if (isFrameDesign(frameStyle)) {
    const inset = frameInsets(frameStyle, width, height, spacing);
    return {
      x: inset.left,
      y: inset.top,
      w: Math.max(1, width - inset.left - inset.right),
      h: Math.max(1, height - inset.top - inset.bottom),
    };
  }
  const footer = frameStyle === "polaroid" ? Math.round(height * POLAROID_FOOTER) : 0;
  // A polaroid always keeps a visible white edge even with spacing at 0.
  const pad = frameStyle === "polaroid" ? Math.max(spacing, Math.round(width * 0.04)) : spacing;
  return {
    x: pad,
    y: pad,
    w: Math.max(1, width - pad * 2),
    h: Math.max(1, height - pad * 2 - footer + (footer ? pad : 0)),
  };
}

/** Pixel rectangles of every cell, with `spacing` between neighbours. */
export function cellRects(input: CollageGeometryInput): PixelRect[] {
  const area = photoArea(input);
  const half = input.spacing / 2;
  const eps = 1e-6;

  return input.layout.cells.map((cell) => {
    const left = area.x + cell.x * area.w + (cell.x > eps ? half : 0);
    const top = area.y + cell.y * area.h + (cell.y > eps ? half : 0);
    const right = area.x + (cell.x + cell.w) * area.w - (cell.x + cell.w < 1 - eps ? half : 0);
    const bottom = area.y + (cell.y + cell.h) * area.h - (cell.y + cell.h < 1 - eps ? half : 0);
    return { x: left, y: top, w: Math.max(1, right - left), h: Math.max(1, bottom - top) };
  });
}

// ── Photo placement inside a cell ──────────────────────────────────────

export type CellPlacement = {
  /** 1 = cover the cell exactly; up to MAX_ZOOM. */
  zoom: number;
  /** -1..1 — where the visible window sits inside the overflow. */
  offsetX: number;
  offsetY: number;
};

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;

export const DEFAULT_PLACEMENT: CellPlacement = { zoom: 1, offsetX: 0, offsetY: 0 };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Where to draw an image of `imgW×imgH` inside a `cellW×cellH` cell (relative to the cell). */
export function coverRect(
  imgW: number,
  imgH: number,
  cellW: number,
  cellH: number,
  placement: CellPlacement = DEFAULT_PLACEMENT
): PixelRect {
  const zoom = clamp(placement.zoom, MIN_ZOOM, MAX_ZOOM);
  const scale = Math.max(cellW / imgW, cellH / imgH) * zoom;
  const w = imgW * scale;
  const h = imgH * scale;
  const overflowX = w - cellW;
  const overflowY = h - cellH;
  return {
    x: -overflowX / 2 - (clamp(placement.offsetX, -1, 1) * overflowX) / 2,
    y: -overflowY / 2 - (clamp(placement.offsetY, -1, 1) * overflowY) / 2,
    w,
    h,
  };
}

/** Applies a drag of `dx,dy` cell pixels to a placement (dragging right reveals the left side). */
export function panPlacement(
  placement: CellPlacement,
  dx: number,
  dy: number,
  imgW: number,
  imgH: number,
  cellW: number,
  cellH: number
): CellPlacement {
  const rect = coverRect(imgW, imgH, cellW, cellH, placement);
  const overflowX = rect.w - cellW;
  const overflowY = rect.h - cellH;
  return {
    zoom: placement.zoom,
    offsetX: overflowX > 0.5 ? clamp(placement.offsetX - (2 * dx) / overflowX, -1, 1) : 0,
    offsetY: overflowY > 0.5 ? clamp(placement.offsetY - (2 * dy) / overflowY, -1, 1) : 0,
  };
}

export function zoomPlacement(placement: CellPlacement, zoom: number): CellPlacement {
  return { ...placement, zoom: clamp(zoom, MIN_ZOOM, MAX_ZOOM) };
}

// ── Filters ────────────────────────────────────────────────────────────

/**
 * Each filter is a short list of CSS filter functions plus an optional colour
 * wash. The preview uses the CSS `filter` property; the export applies the same
 * functions pixel by pixel (Filter Effects spec matrices), so it works in every
 * browser, including Safari, whose canvas has no `filter` support.
 */
export type FilterOp =
  | { kind: "brightness"; amount: number }
  | { kind: "contrast"; amount: number }
  | { kind: "saturate"; amount: number }
  | { kind: "grayscale"; amount: number }
  | { kind: "sepia"; amount: number };

export type CollageFilter = {
  id: string;
  label: string;
  ops: FilterOp[];
  /** A translucent colour laid over the photo, e.g. "rgba(255,140,40,0.1)". */
  tint?: string;
};

const op = (kind: FilterOp["kind"], amount: number) => ({ kind, amount }) as FilterOp;

export const COLLAGE_FILTERS: CollageFilter[] = [
  { id: "original", label: "Original", ops: [] },
  { id: "vivid", label: "Vivid", ops: [op("contrast", 1.1), op("saturate", 1.35)] },
  {
    id: "warm",
    label: "Warm",
    ops: [op("saturate", 1.15), op("brightness", 1.03)],
    tint: "rgba(255,140,40,0.10)",
  },
  {
    id: "cool",
    label: "Cool",
    ops: [op("saturate", 0.9), op("contrast", 1.05)],
    tint: "rgba(80,140,255,0.10)",
  },
  {
    id: "fade",
    label: "Fade",
    ops: [op("contrast", 0.85), op("brightness", 1.08), op("saturate", 0.8)],
  },
  { id: "mono", label: "Mono", ops: [op("grayscale", 1)] },
  {
    id: "noir",
    label: "Noir",
    ops: [op("grayscale", 1), op("contrast", 1.35), op("brightness", 0.95)],
  },
  {
    id: "vintage",
    label: "Vintage",
    ops: [op("sepia", 0.45), op("contrast", 0.9), op("brightness", 1.05), op("saturate", 0.85)],
  },
  {
    id: "golden",
    label: "Golden",
    ops: [op("sepia", 0.3), op("saturate", 1.4), op("brightness", 1.05)],
    tint: "rgba(255,170,60,0.08)",
  },
  {
    id: "dreamy",
    label: "Dreamy",
    ops: [op("brightness", 1.1), op("saturate", 1.1), op("contrast", 0.9)],
    tint: "rgba(255,182,193,0.12)",
  },
  {
    id: "film",
    label: "Film",
    ops: [op("sepia", 0.15), op("contrast", 1.05), op("saturate", 0.85)],
    tint: "rgba(0,90,70,0.06)",
  },
  {
    id: "retro",
    label: "Retro",
    ops: [op("sepia", 0.25), op("saturate", 1.3), op("contrast", 1.1)],
    tint: "rgba(255,120,0,0.06)",
  },
  {
    id: "rose",
    label: "Rosé",
    ops: [op("saturate", 1.1), op("brightness", 1.04)],
    tint: "rgba(255,105,180,0.10)",
  },
  { id: "lush", label: "Lush", ops: [op("saturate", 1.5), op("contrast", 1.05), op("brightness", 0.98)] },
  {
    id: "matte",
    label: "Matte",
    ops: [op("contrast", 0.8), op("brightness", 1.05), op("saturate", 0.9)],
    tint: "rgba(40,30,60,0.08)",
  },
  {
    id: "sunset",
    label: "Sunset",
    ops: [op("sepia", 0.2), op("saturate", 1.3)],
    tint: "rgba(255,94,58,0.12)",
  },
  {
    id: "frost",
    label: "Frost",
    ops: [op("saturate", 0.7), op("brightness", 1.08)],
    tint: "rgba(180,220,255,0.14)",
  },
  { id: "silver", label: "Silver", ops: [op("grayscale", 1), op("contrast", 0.9), op("brightness", 1.1)] },
];

export function collageFilter(id: string) {
  return COLLAGE_FILTERS.find((filter) => filter.id === id) ?? COLLAGE_FILTERS[0];
}

/** The CSS `filter` value for the live preview. */
export function filterCss(filter: CollageFilter) {
  if (!filter.ops.length) return "none";
  return filter.ops.map((o) => `${o.kind}(${o.amount})`).join(" ");
}

type Matrix3 = [number, number, number, number, number, number, number, number, number];

function opMatrix(o: FilterOp): Matrix3 | null {
  switch (o.kind) {
    case "grayscale": {
      const s = 1 - clamp(o.amount, 0, 1);
      return [
        0.2126 + 0.7874 * s, 0.7152 - 0.7152 * s, 0.0722 - 0.0722 * s,
        0.2126 - 0.2126 * s, 0.7152 + 0.2848 * s, 0.0722 - 0.0722 * s,
        0.2126 - 0.2126 * s, 0.7152 - 0.7152 * s, 0.0722 + 0.9278 * s,
      ];
    }
    case "sepia": {
      const s = 1 - clamp(o.amount, 0, 1);
      return [
        0.393 + 0.607 * s, 0.769 - 0.769 * s, 0.189 - 0.189 * s,
        0.349 - 0.349 * s, 0.686 + 0.314 * s, 0.168 - 0.168 * s,
        0.272 - 0.272 * s, 0.534 - 0.534 * s, 0.131 + 0.869 * s,
      ];
    }
    case "saturate": {
      const s = Math.max(0, o.amount);
      return [
        0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s,
        0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s,
        0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s,
      ];
    }
    default:
      return null;
  }
}

const clampByte = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

/** Applies a filter's functions to RGBA pixels in place (alpha untouched). */
export function applyFilterOps(pixels: Uint8ClampedArray | number[], ops: FilterOp[]) {
  for (const o of ops) {
    const m = opMatrix(o);
    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];
      if (m) {
        pixels[i] = clampByte(m[0] * r + m[1] * g + m[2] * b);
        pixels[i + 1] = clampByte(m[3] * r + m[4] * g + m[5] * b);
        pixels[i + 2] = clampByte(m[6] * r + m[7] * g + m[8] * b);
      } else if (o.kind === "brightness") {
        pixels[i] = clampByte(r * o.amount);
        pixels[i + 1] = clampByte(g * o.amount);
        pixels[i + 2] = clampByte(b * o.amount);
      } else if (o.kind === "contrast") {
        const offset = 127.5 * (1 - o.amount);
        pixels[i] = clampByte(r * o.amount + offset);
        pixels[i + 1] = clampByte(g * o.amount + offset);
        pixels[i + 2] = clampByte(b * o.amount + offset);
      }
    }
  }
  return pixels;
}

// ── Colours & text ─────────────────────────────────────────────────────

/** Whether dark text reads better than white on `hex`. */
export function prefersDarkText(hex: string) {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? value.split("").map((c) => c + c).join("") : value;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return true;
  const channel = (shift: number) => {
    const c = ((num >> shift) & 255) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(16) + 0.7152 * channel(8) + 0.0722 * channel(0);
  return luminance > 0.4;
}

/** Default caption for a shared collage. */
export function collageShareText(eventName: string, eventUrl: string) {
  return `Moments from ${eventName} 📸\n${eventUrl}`;
}

export function threadsShareUrl(text: string) {
  return `https://www.threads.net/intent/post?text=${encodeURIComponent(text)}`;
}

export function collageFileName(eventName: string, now = new Date()) {
  const base = eventName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const stamp = now.toISOString().slice(0, 19).replace(/[-:T]/g, "");
  return `${base || "event"}-collage-${stamp}.jpg`;
}
