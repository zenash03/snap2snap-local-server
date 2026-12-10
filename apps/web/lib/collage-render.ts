import {
  drawFrameOver,
  drawFrameUnder,
  drawImageFrameOver,
  isFrameDesign,
  type ImageFrameDrawInput,
  type FrameDrawInput,
  type FrameFonts,
  type FramePalette,
} from "@/lib/collage-frames";
import {
  applyFilterOps,
  photoArea,
  cellRects,
  coverRect,
  POLAROID_FOOTER,
  prefersDarkText,
  type CellPlacement,
  type CollageFilter,
  type CollageLayout,
  type FrameStyle,
} from "@/lib/collage";

export type CollageRenderCell = {
  image: HTMLImageElement | null;
  placement: CellPlacement;
};

export type CollageRenderSpec = {
  width: number;
  height: number;
  layout: CollageLayout;
  cells: CollageRenderCell[];
  spacing: number;
  /** Corner radius of each photo, in canvas pixels. */
  radius: number;
  background: string;
  frameStyle: FrameStyle;
  filter: CollageFilter;
  /** Event frame overlay, drawn over everything when frameStyle is "event". */
  frameImage?: HTMLImageElement | null;
  label?: { title: string; subtitle?: string } | null;
  /** Colours and fonts for themed frame designs (frameStyle is a FrameDesignId). */
  design?: { palette: FramePalette; fonts: FrameFonts; tagline?: string } | null;
  /** A theme image frame (frameStyle is "image:<n>"): drawn over the photos. */
  imageFrame?: {
    image: HTMLImageElement | null;
    area: { x: number; y: number; w: number; h: number };
    fonts: FrameFonts;
    text?: ImageFrameDrawInput["style"];
  } | null;
};

const FONT_STACK = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

/** Draws one photo, cropped and filtered, into a cell-sized canvas. */
function renderCell(
  image: HTMLImageElement,
  placement: CellPlacement,
  w: number,
  h: number,
  filter: CollageFilter
) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  const ctx = canvas.getContext("2d", { willReadFrequently: filter.ops.length > 0 });
  if (!ctx) return canvas;

  const rect = coverRect(image.naturalWidth, image.naturalHeight, canvas.width, canvas.height, placement);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, rect.x, rect.y, rect.w, rect.h);

  if (filter.ops.length) {
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    applyFilterOps(data.data, filter.ops);
    ctx.putImageData(data, 0, 0);
  }
  if (filter.tint) {
    ctx.fillStyle = filter.tint;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  return canvas;
}

/** Renders the full collage at its real size. */
export function renderCollage(spec: CollageRenderSpec) {
  const canvas = document.createElement("canvas");
  canvas.width = spec.width;
  canvas.height = spec.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser could not create the image.");

  const geometry = {
    width: spec.width,
    height: spec.height,
    layout: spec.layout,
    spacing: spec.spacing,
    frameStyle: spec.frameStyle,
    imageArea: spec.imageFrame?.area,
  };
  const frameInput: FrameDrawInput | null =
    isFrameDesign(spec.frameStyle) && spec.design
      ? {
          id: spec.frameStyle,
          width: spec.width,
          height: spec.height,
          palette: spec.design.palette,
          fonts: spec.design.fonts,
          text: spec.label ?? { title: "" },
          area: photoArea(geometry),
          tagline: spec.design.tagline,
        }
      : null;

  if (frameInput) {
    drawFrameUnder(ctx, frameInput);
  } else {
    ctx.fillStyle = spec.background;
    ctx.fillRect(0, 0, spec.width, spec.height);
  }

  const rects = cellRects(geometry);

  const darkText = prefersDarkText(frameInput ? frameBackground(frameInput) : spec.background);

  rects.forEach((rect, index) => {
    const cell = spec.cells[index];
    ctx.save();
    roundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, spec.radius);
    ctx.clip();
    if (cell?.image) {
      const tile = renderCell(cell.image, cell.placement, rect.w, rect.h, spec.filter);
      ctx.drawImage(tile, rect.x, rect.y, rect.w, rect.h);
    } else {
      ctx.fillStyle = darkText ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.08)";
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    }
    ctx.restore();
  });

  const label = spec.label;
  if (spec.frameStyle === "polaroid") {
    const footer = Math.round(spec.height * POLAROID_FOOTER);
    const top = spec.height - footer;
    ctx.fillStyle = darkText ? "#16131f" : "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const maxWidth = spec.width * 0.86;
    const titleSize = Math.round(footer * 0.26);
    ctx.font = `700 ${titleSize}px ${FONT_STACK}`;
    const title = label?.title ?? "";
    const subtitle = label?.subtitle ?? "";
    const centerY = top + footer / 2;
    ctx.fillText(fitText(ctx, title, maxWidth), spec.width / 2, subtitle ? centerY - titleSize * 0.45 : centerY);
    if (subtitle) {
      ctx.globalAlpha = 0.6;
      ctx.font = `500 ${Math.round(titleSize * 0.6)}px ${FONT_STACK}`;
      ctx.fillText(fitText(ctx, subtitle, maxWidth), spec.width / 2, centerY + titleSize * 0.65);
      ctx.globalAlpha = 1;
    }
  } else if (label?.title && spec.frameStyle === "clean") {
    // A small pill near the bottom edge.
    const size = Math.round(spec.width * 0.032);
    ctx.font = `700 ${size}px ${FONT_STACK}`;
    const text = fitText(ctx, label.title, spec.width * 0.7);
    const padX = size * 0.9;
    const pillW = ctx.measureText(text).width + padX * 2;
    const pillH = size * 2.1;
    const x = (spec.width - pillW) / 2;
    const y = spec.height - pillH - Math.max(spec.spacing, spec.height * 0.035);
    ctx.fillStyle = "rgba(11,9,19,0.72)";
    roundedRectPath(ctx, x, y, pillW, pillH, pillH / 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, spec.width / 2, y + pillH / 2 + size * 0.04);
  }

  if (frameInput) drawFrameOver(ctx, frameInput);

  if (spec.imageFrame) {
    drawImageFrameOver(ctx, {
      image: spec.imageFrame.image,
      width: spec.width,
      height: spec.height,
      fonts: spec.imageFrame.fonts,
      text: spec.label ?? { title: "" },
      style: spec.imageFrame.text,
    });
  }

  if (spec.frameStyle === "event" && spec.frameImage) {
    ctx.drawImage(spec.frameImage, 0, 0, spec.width, spec.height);
  }

  return canvas;
}

/** The colour a themed frame paints behind the photos (for empty-cell contrast). */
export function frameBackground(input: Pick<FrameDrawInput, "id" | "palette">) {
  if (input.id === "filmstrip") return "#111111";
  if (input.id === "neon") return "#0A0612";
  return input.palette.paper;
}

export function canvasToJpeg(canvas: HTMLCanvasElement, quality = 0.92) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not create the image."))),
      "image/jpeg",
      quality
    );
  });
}

export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not load this photo."));
    image.src = src;
  });
}

/**
 * Fetches a remote photo as a same-origin blob URL so it can be drawn on a
 * canvas without tainting it. Tries the storage URL directly (works when the
 * bucket sends CORS headers), then falls back to the app's storage proxy.
 */
export async function fetchImageAsObjectUrl(url: string) {
  let blob: Blob | null = null;
  try {
    const direct = await fetch(url, { mode: "cors", credentials: "omit" });
    if (direct.ok) blob = await direct.blob();
  } catch {
    blob = null;
  }

  if (!blob) {
    const proxied = await fetch("/api/media-file", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    if (!proxied.ok) throw new Error("Could not load this photo from the album.");
    blob = await proxied.blob();
  }

  return URL.createObjectURL(blob);
}
