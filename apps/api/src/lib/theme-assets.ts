/**
 * Frame images for themes: PNGs (designed in Canva, Figma…) with a
 * transparent window where the collage photos show through. Admins upload
 * them; they're stored under theme-assets/ and themes refer to that key.
 */
import { randomUUID } from "node:crypto";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";
import {
  THEME_FRAME_SIZES,
  themeFrameImageSources,
  type ThemeDefinition,
  type ThemeFrameSize,
} from "@app/shared/themes";
import { getSignedReadUrl, r2, R2_BUCKET } from "./r2.js";

export const THEME_ASSET_PREFIX = "theme-assets/";
export const THEME_ASSET_MAX_BYTES = 5 * 1024 * 1024;

/** Pixels at or below this alpha count as see-through. */
const TRANSPARENT_ALPHA = 16;
/** Width the alpha mask is measured at (enough for a 0.2% accurate window). */
const MASK_WIDTH = 540;

export type FrameImageInfo = {
  size: ThemeFrameSize;
  width: number;
  height: number;
  /** The transparent window, as fractions of the image. */
  area: { x: number; y: number; w: number; h: number };
};

export class FrameImageError extends Error {}

const round = (value: number) => Math.round(value * 1000) / 1000;

/** The collage size whose shape matches, within 1%. */
export function frameSizeFor(width: number, height: number): ThemeFrameSize | null {
  const ratio = height / width;
  for (const [size, dims] of Object.entries(THEME_FRAME_SIZES) as [ThemeFrameSize, { width: number; height: number }][]) {
    const expected = dims.height / dims.width;
    if (Math.abs(ratio - expected) / expected <= 0.01) return size;
  }
  return null;
}

/**
 * Bounding box of the see-through pixels in an alpha mask, as fractions.
 * Null when nothing is transparent.
 */
export function transparentBounds(alpha: Uint8Array, width: number, height: number) {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      if (alpha[row + x] > TRANSPARENT_ALPHA) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < 0) return null;
  return {
    x: round(minX / width),
    y: round(minY / height),
    w: round((maxX + 1 - minX) / width),
    h: round((maxY + 1 - minY) / height),
  };
}

/**
 * Checks an uploaded frame image and finds its photo window. Returns the
 * image re-encoded as a clean PNG (no metadata), at most 1080 px wide.
 */
export async function prepareFrameImage(input: Buffer): Promise<{ png: Buffer; info: FrameImageInfo }> {
  let meta: sharp.Metadata;
  try {
    meta = await sharp(input).metadata();
  } catch {
    throw new FrameImageError("This file isn't an image we can read. Upload a PNG.");
  }
  if (meta.format !== "png") throw new FrameImageError("Upload a PNG: it keeps the transparent window for the photos.");
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  if (width < 540) throw new FrameImageError("The image must be at least 540 px wide (1080 px is best).");
  const size = frameSizeFor(width, height);
  if (!size) {
    throw new FrameImageError(
      `The image is ${width}×${height}. Use 1080×1920 (Story), 1080×1350 (Post) or 1080×1080 (Square).`
    );
  }
  if (!meta.hasAlpha) throw new FrameImageError("The image has no transparency. Cut out the area where the photos go.");

  const maskHeight = Math.round((MASK_WIDTH * height) / width);
  const alpha = await sharp(input)
    .resize(MASK_WIDTH, maskHeight, { fit: "fill" })
    .ensureAlpha()
    .extractChannel(3)
    .raw()
    .toBuffer();
  const area = transparentBounds(new Uint8Array(alpha), MASK_WIDTH, maskHeight);
  if (!area) throw new FrameImageError("The image has no see-through area. Cut out the area where the photos go.");
  if (area.w < 0.2 || area.h < 0.2) {
    throw new FrameImageError("The see-through area is too small for photos. Make the window bigger.");
  }

  const target = THEME_FRAME_SIZES[size];
  const png = await sharp(input)
    .resize(target.width, target.height, { fit: "fill" })
    .png({ compressionLevel: 9 })
    .toBuffer();
  return { png, info: { size, width: target.width, height: target.height, area } };
}

/** Stores a prepared frame image and returns its theme src (theme-assets/<id>.png). */
export async function storeFrameImage(png: Buffer) {
  const src = `${THEME_ASSET_PREFIX}${randomUUID()}.png`;
  await r2.send(
    new PutObjectCommand({
      Bucket: R2_BUCKET,
      Key: src,
      Body: png,
      ContentType: "image/png",
      CacheControl: "public, max-age=31536000, immutable",
    })
  );
  return src;
}

/**
 * Loadable URLs for a theme's uploaded frame images (signed storage links).
 * Bundled /theme-frames/ files need none: the web app serves them.
 */
export async function themeImageUrls(theme: ThemeDefinition): Promise<Record<string, string>> {
  const uploads = themeFrameImageSources(theme).filter((src) => src.startsWith(THEME_ASSET_PREFIX));
  const entries = await Promise.all(
    uploads.map(async (src) => [src, await getSignedReadUrl(src).catch(() => null)] as const)
  );
  return Object.fromEntries(entries.filter((entry): entry is readonly [string, string] => Boolean(entry[1])));
}
