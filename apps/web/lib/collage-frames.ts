/**
 * Themed collage frames. Each design reserves margins around the photos
 * (`frameInsets`, pure and unit-tested) and paints itself in two passes:
 * `drawFrameUnder` before the photos (background, confetti…) and
 * `drawFrameOver` after them (text, sprocket holes, glow). The studio preview
 * and the exported image both call these, so they always match.
 *
 * Themed frames always carry the event name and date.
 */
import type { PixelRect } from "@/lib/collage";

export type FrameDesignId =
  | "band"
  | "elegant"
  | "filmstrip"
  | "confetti"
  | "neon"
  | "magazine"
  | "header";

export const FRAME_DESIGNS: Record<FrameDesignId, { label: string }> = {
  band: { label: "Name band" },
  elegant: { label: "Elegant" },
  filmstrip: { label: "Film strip" },
  confetti: { label: "Confetti" },
  neon: { label: "Neon" },
  magazine: { label: "Cover" },
  header: { label: "Header" },
};

export function isFrameDesign(value: string): value is FrameDesignId {
  return value in FRAME_DESIGNS;
}

export type FramePalette = {
  paper: string;
  ink: string;
  accent: string;
  accentInk: string;
  muted: string;
};

/** Resolved CSS font-family strings, usable in `ctx.font`. */
export type FrameFonts = { heading: string; body: string };

export type FrameText = { title: string; subtitle?: string };

export type Insets = { top: number; right: number; bottom: number; left: number };

/** Margins a design keeps free of photos, in canvas pixels. */
export function frameInsets(id: FrameDesignId, width: number, height: number, spacing: number): Insets {
  const edge = Math.max(spacing, Math.round(width * 0.03));
  const r = Math.round;
  switch (id) {
    case "band":
      return { top: edge, right: edge, bottom: r(height * 0.14), left: edge };
    case "elegant": {
      const side = Math.max(spacing, r(width * 0.075));
      return { top: side, right: side, bottom: r(height * 0.17), left: side };
    }
    case "filmstrip": {
      const side = r(width * 0.1);
      return { top: Math.max(spacing, r(height * 0.04)), right: side, bottom: r(height * 0.08), left: side };
    }
    case "confetti": {
      const side = Math.max(spacing, r(width * 0.065));
      return { top: Math.max(spacing, r(height * 0.05)), right: side, bottom: r(height * 0.16), left: side };
    }
    case "neon": {
      const side = Math.max(spacing, r(width * 0.08));
      return { top: Math.max(spacing, r(height * 0.06)), right: side, bottom: r(height * 0.16), left: side };
    }
    case "magazine":
      return { top: r(height * 0.17), right: edge, bottom: edge, left: edge };
    case "header":
      return { top: r(height * 0.13), right: edge, bottom: edge, left: edge };
  }
}

// ── Drawing helpers ────────────────────────────────────────────────────

type Ctx = CanvasRenderingContext2D;

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fit(ctx: Ctx, text: string, maxWidth: number) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

/** Largest font size (up to `max`) at which `text` fits `maxWidth`. */
function fitSize(ctx: Ctx, text: string, font: (size: number) => string, max: number, maxWidth: number) {
  let size = max;
  ctx.font = font(size);
  const width = ctx.measureText(text).width;
  if (width > maxWidth) size = Math.max(max * 0.3, (size * maxWidth) / width);
  return size;
}

function setSpacing(ctx: Ctx, px: number) {
  // Canvas letter-spacing is newer than the rest of the API; skip it where missing.
  if ("letterSpacing" in ctx) (ctx as Ctx & { letterSpacing: string }).letterSpacing = `${px}px`;
}

function text(
  ctx: Ctx,
  value: string,
  x: number,
  y: number,
  opts: { font: string; color: string; align?: CanvasTextAlign; maxWidth: number; spacing?: number }
) {
  ctx.font = opts.font;
  ctx.fillStyle = opts.color;
  ctx.textAlign = opts.align ?? "center";
  ctx.textBaseline = "middle";
  setSpacing(ctx, opts.spacing ?? 0);
  ctx.fillText(fit(ctx, value, opts.maxWidth), x, y);
  setSpacing(ctx, 0);
}

/** Small deterministic PRNG so confetti lands in the same spots every render. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/** `#rrggbb` → `rgba(…)`; other colour formats are returned unchanged. */
function withAlpha(hex: string, alpha: number) {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) return hex;
  const n = Number.parseInt(match[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

const CONFETTI_COLORS = ["#FF5A4E", "#FFC400", "#38BDF8", "#22C55E", "#A855F7", "#FF7AB6"];
const NEON_SECOND = "#22D3EE";
const FILM = "#111111";

// ── Passes ─────────────────────────────────────────────────────────────

export type FrameDrawInput = {
  id: FrameDesignId;
  width: number;
  height: number;
  palette: FramePalette;
  fonts: FrameFonts;
  text: FrameText;
  /** Where the photos sit (from photoArea). */
  area: PixelRect;
  /** Small extra line some frames print (the Cover frame's corner text). */
  tagline?: string;
};

/** Background and decoration that sit behind the photos. */
export function drawFrameUnder(ctx: Ctx, input: FrameDrawInput) {
  const { id, width: W, height: H, palette } = input;
  const background = id === "filmstrip" ? FILM : id === "neon" ? "#0A0612" : palette.paper;
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, W, H);

  if (id === "confetti") {
    const rand = seeded(7);
    const count = Math.round((W * H) / 9000);
    for (let i = 0; i < count; i += 1) {
      const x = rand() * W;
      const y = rand() * H;
      const size = W * (0.008 + rand() * 0.012);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rand() * Math.PI);
      ctx.fillStyle = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      if (i % 3 === 0) {
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-size, -size * 0.35, size * 2, size * 0.7);
      }
      ctx.restore();
    }
  }

  if (id === "neon") {
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, W * 0.9);
    glow.addColorStop(0, withAlpha(palette.accent, 0.33));
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    const glow2 = ctx.createRadialGradient(W, H, 0, W, H, W * 0.9);
    glow2.addColorStop(0, withAlpha(NEON_SECOND, 0.27));
    glow2.addColorStop(1, "transparent");
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, W, H);
  }
}

/** Text and decoration drawn on top of the photos. */
export function drawFrameOver(ctx: Ctx, input: FrameDrawInput) {
  const { id, width: W, height: H, palette, fonts, area } = input;
  const title = input.text.title;
  const subtitle = input.text.subtitle ?? "";
  const heading = (size: number, weight = 700) => `${weight} ${size}px ${fonts.heading}`;
  const body = (size: number, weight = 600) => `${weight} ${size}px ${fonts.body}`;
  const footerTop = area.y + area.h;
  const footerH = H - footerTop;

  switch (id) {
    case "band": {
      const bandTop = footerTop + Math.round(W * 0.02);
      ctx.fillStyle = palette.accent;
      ctx.fillRect(0, bandTop, W, H - bandTop);
      const bandH = H - bandTop;
      const maxWidth = W * 0.86;
      const size = fitSize(ctx, title, heading, bandH * 0.3, maxWidth);
      const cy = bandTop + bandH / 2;
      text(ctx, title, W / 2, subtitle ? cy - size * 0.42 : cy, {
        font: heading(size),
        color: palette.accentInk,
        maxWidth,
      });
      if (subtitle) {
        text(ctx, subtitle.toUpperCase(), W / 2, cy + size * 0.68, {
          font: body(Math.round(size * 0.42), 700),
          color: palette.accentInk,
          maxWidth,
          spacing: size * 0.08,
        });
      }
      break;
    }

    case "elegant": {
      ctx.strokeStyle = palette.accent;
      const outer = W * 0.028;
      ctx.lineWidth = Math.max(2, W * 0.003);
      ctx.strokeRect(outer, outer, W - outer * 2, H - outer * 2);
      ctx.lineWidth = Math.max(1, W * 0.0015);
      const inner = outer + W * 0.012;
      ctx.strokeRect(inner, inner, W - inner * 2, H - inner * 2);
      // Fine line hugging the photos.
      const gap = W * 0.012;
      ctx.strokeRect(area.x - gap, area.y - gap, area.w + gap * 2, area.h + gap * 2);

      const cy = footerTop + footerH * 0.47;
      const maxWidth = W * 0.78;
      const size = fitSize(ctx, title, (s) => `italic 600 ${s}px ${fonts.heading}`, footerH * 0.26, maxWidth);
      text(ctx, title, W / 2, cy - size * 0.35, {
        font: `italic 600 ${size}px ${fonts.heading}`,
        color: palette.ink,
        maxWidth,
      });
      // Ornament: line ✦ line
      const oy = cy + size * 0.55;
      const half = W * 0.12;
      ctx.lineWidth = Math.max(1, W * 0.0015);
      ctx.beginPath();
      ctx.moveTo(W / 2 - half, oy);
      ctx.lineTo(W / 2 - size * 0.35, oy);
      ctx.moveTo(W / 2 + size * 0.35, oy);
      ctx.lineTo(W / 2 + half, oy);
      ctx.stroke();
      text(ctx, "✦", W / 2, oy, { font: `${Math.round(size * 0.4)}px ${fonts.heading}`, color: palette.accent, maxWidth });
      if (subtitle) {
        text(ctx, subtitle.toUpperCase(), W / 2, oy + size * 0.6, {
          font: body(Math.round(size * 0.33), 600),
          color: palette.muted,
          maxWidth,
          spacing: size * 0.09,
        });
      }
      break;
    }

    case "filmstrip": {
      const holeW = area.x * 0.36;
      const holeH = holeW * 1.35;
      const step = holeH * 2;
      ctx.fillStyle = "#F4F1EA";
      for (let y = step * 0.5; y < H - holeH; y += step) {
        roundRect(ctx, (area.x - holeW) / 2, y, holeW, holeH, holeW * 0.22);
        ctx.fill();
        roundRect(ctx, W - area.x + (area.x - holeW) / 2, y, holeW, holeH, holeW * 0.22);
        ctx.fill();
      }
      const cy = footerTop + footerH / 2;
      const size = Math.round(footerH * 0.32);
      text(ctx, title.toUpperCase(), area.x, cy, {
        font: body(size, 800),
        color: "#F4F1EA",
        align: "left",
        maxWidth: area.w * (subtitle ? 0.62 : 1),
        spacing: size * 0.12,
      });
      if (subtitle) {
        text(ctx, subtitle, area.x + area.w, cy, {
          font: body(Math.round(size * 0.8), 600),
          color: "#F4F1EA99",
          align: "right",
          maxWidth: area.w * 0.36,
        });
      }
      break;
    }

    case "confetti": {
      const maxWidth = W * 0.8;
      const size = fitSize(ctx, title, heading, footerH * 0.28, maxWidth - footerH * 0.4);
      ctx.font = heading(size);
      const pillW = Math.min(W * 0.9, ctx.measureText(title).width + size * 1.6);
      const pillH = size * 1.75;
      const cy = footerTop + footerH * (subtitle ? 0.42 : 0.5);
      ctx.save();
      ctx.translate(W / 2, cy);
      ctx.rotate(-0.025);
      ctx.fillStyle = palette.accent;
      roundRect(ctx, -pillW / 2, -pillH / 2, pillW, pillH, pillH / 2);
      ctx.fill();
      text(ctx, title, 0, size * 0.04, { font: heading(size), color: palette.accentInk, maxWidth: pillW - size });
      ctx.restore();
      if (subtitle) {
        text(ctx, subtitle, W / 2, cy + pillH * 0.5 + size * 0.55, {
          font: body(Math.round(size * 0.5), 700),
          color: palette.ink,
          maxWidth,
        });
      }
      break;
    }

    case "neon": {
      const pad = W * 0.018;
      ctx.save();
      ctx.lineWidth = Math.max(3, W * 0.006);
      ctx.shadowBlur = W * 0.03;
      ctx.strokeStyle = palette.accent;
      ctx.shadowColor = palette.accent;
      roundRect(ctx, area.x - pad, area.y - pad, area.w + pad * 2, area.h + pad * 2, W * 0.03);
      ctx.stroke();
      ctx.strokeStyle = NEON_SECOND;
      ctx.shadowColor = NEON_SECOND;
      ctx.lineWidth = Math.max(2, W * 0.003);
      roundRect(ctx, area.x - pad * 2, area.y - pad * 2, area.w + pad * 4, area.h + pad * 4, W * 0.04);
      ctx.stroke();

      const maxWidth = W * 0.84;
      const size = fitSize(ctx, title, heading, footerH * 0.3, maxWidth);
      const cy = footerTop + footerH * (subtitle ? 0.45 : 0.5);
      ctx.shadowColor = palette.accent;
      ctx.shadowBlur = size * 0.5;
      text(ctx, title, W / 2, cy, { font: heading(size), color: "#FFFFFF", maxWidth });
      ctx.shadowBlur = size * 0.3;
      ctx.shadowColor = NEON_SECOND;
      if (subtitle) {
        text(ctx, subtitle.toUpperCase(), W / 2, cy + size * 0.85, {
          font: body(Math.round(size * 0.4), 800),
          color: NEON_SECOND,
          maxWidth,
          spacing: size * 0.1,
        });
      }
      ctx.restore();
      break;
    }

    case "magazine": {
      const top = area.y;
      const maxWidth = W - area.x * 2;
      const size = fitSize(ctx, title, (s) => heading(s, 800), top * 0.5, maxWidth);
      text(ctx, title, W / 2, top * 0.42, { font: heading(size, 800), color: palette.ink, maxWidth });
      const lineY = top * 0.78;
      ctx.fillStyle = palette.ink;
      ctx.fillRect(area.x, lineY - top * 0.09, area.w, Math.max(2, H * 0.0015));
      const small = Math.round(top * 0.085);
      if (subtitle) {
        text(ctx, subtitle.toUpperCase(), area.x, lineY, {
          font: body(small, 800),
          color: palette.ink,
          align: "left",
          maxWidth: area.w * 0.52,
          spacing: top * 0.01,
        });
      }
      text(ctx, (input.tagline ?? "Snapped by guests").toUpperCase(), area.x + area.w, lineY, {
        font: body(small, 800),
        color: palette.accent,
        align: "right",
        maxWidth: area.w * 0.46,
        spacing: top * 0.01,
      });
      break;
    }

    case "header": {
      const top = area.y;
      const barW = Math.max(6, W * 0.012);
      ctx.fillStyle = palette.accent;
      ctx.fillRect(area.x, top * 0.24, barW, top * 0.56);
      const x = area.x + barW * 2.4;
      const maxWidth = area.w - barW * 2.4;
      const size = fitSize(ctx, title, heading, top * (subtitle ? 0.3 : 0.38), maxWidth);
      text(ctx, title, x, top * (subtitle ? 0.4 : 0.52), {
        font: heading(size),
        color: palette.ink,
        align: "left",
        maxWidth,
      });
      if (subtitle) {
        text(ctx, subtitle, x, top * 0.68, {
          font: body(Math.round(size * 0.52), 600),
          color: palette.muted,
          align: "left",
          maxWidth,
        });
      }
      break;
    }
  }
}

/** Reads the font-family behind a CSS variable (e.g. --font-display), for `ctx.font`. */
export function resolveFontFamily(variable: string, fallback = "sans-serif") {
  if (typeof document === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  return value ? `${value}, ${fallback}` : fallback;
}

// ── Image frames (a designed PNG with a transparent photo window) ──────

export type ImageFrameDrawInput = {
  image: CanvasImageSource | null;
  width: number;
  height: number;
  fonts: FrameFonts;
  text: FrameText;
  /** Where and how the event name is printed; none prints nothing. */
  style?: { y: number; color: string; size: number; font?: "heading" | "body"; date?: boolean } | null;
};

/** Draws an image frame over the photos, then the event name (and date) on top. */
export function drawImageFrameOver(ctx: Ctx, input: ImageFrameDrawInput) {
  const { width, height, style } = input;
  if (input.image) ctx.drawImage(input.image, 0, 0, width, height);
  if (!style || !input.text.title) return;
  const family = style.font === "body" ? input.fonts.body : input.fonts.heading;
  const maxWidth = width * 0.84;
  const font = (size: number) => `700 ${size}px ${family}`;
  // A little under the full width, so rounding never tips the name into "…".
  const size = fitSize(ctx, input.text.title, font, style.size * height, maxWidth * 0.97);
  const subtitle = style.date !== false ? input.text.subtitle : undefined;
  const titleY = subtitle ? style.y * height - size * 0.32 : style.y * height;
  text(ctx, input.text.title, width / 2, titleY, { font: font(size), color: style.color, maxWidth });
  if (subtitle) {
    ctx.globalAlpha = 0.8;
    text(ctx, subtitle, width / 2, titleY + size * 0.95, {
      font: `600 ${Math.round(size * 0.42)}px ${input.fonts.body}`,
      color: style.color,
      maxWidth,
      spacing: size * 0.04,
    });
    ctx.globalAlpha = 1;
  }
}
