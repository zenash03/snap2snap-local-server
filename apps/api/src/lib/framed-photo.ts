import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";
import { eq } from "drizzle-orm";
import { db } from "@app/shared/db";
import { media } from "@app/shared/schema";
import { previewStorageKey } from "./media-thumbnail.js";
import { r2, R2_BUCKET } from "./r2.js";

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function frameStamp(frameKind: string, frameKey: string | null) {
  if (frameKind === "custom" && frameKey) {
    const stamp = frameKey.slice(-18).replace(/[^a-z0-9]/gi, "");
    return stamp || "custom";
  }
  return "snap2snap";
}

export function framedObjectKey(storageKey: string, stamp: string) {
  return `${storageKey}.frame-${stamp}.jpg`;
}

async function readObject(key: string) {
  const object = await r2.send(new GetObjectCommand({ Bucket: R2_BUCKET, Key: key }));
  if (!object.Body) return null;
  return Buffer.from(await object.Body.transformToByteArray());
}

function templateOverlay(width: number, height: number, uploaderName: string) {
  const top = Math.max(72, Math.round(height * 0.11));
  const bottom = Math.max(88, Math.round(height * 0.14));
  const side = Math.max(16, Math.round(width * 0.03));
  const name = escapeXml((uploaderName || "Guest").slice(0, 40));
  const titleSize = Math.max(22, Math.round(top * 0.32));
  const nameSize = Math.max(22, Math.round(bottom * 0.34));
  const mark = Math.round(top * 0.28);
  const markX = width - side - mark;
  const markY = Math.round(top / 2);
  return Buffer.from(`<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
    <rect x="0" y="0" width="${width}" height="${top}" fill="#642aee"/>
    <rect x="0" y="${height - bottom}" width="${width}" height="${bottom}" fill="#1a1230"/>
    <rect x="0" y="${top}" width="${side}" height="${Math.max(0, height - top - bottom)}" fill="#642aee"/>
    <rect x="${width - side}" y="${top}" width="${side}" height="${Math.max(0, height - top - bottom)}" fill="#642aee"/>
    <circle cx="${markX}" cy="${markY}" r="${mark}" fill="#c2f22c"/>
    <text x="${markX - mark - 12}" y="${markY + titleSize * 0.35}" text-anchor="end" fill="#ffffff" font-size="${titleSize}" font-family="Arial, sans-serif" font-weight="700">Snap2Snap</text>
    <text x="${width / 2}" y="${height - Math.round(bottom * 0.38)}" text-anchor="middle" fill="#ffffff" font-size="${nameSize}" font-family="Arial, sans-serif">${name}</text>
  </svg>`);
}

export async function ensureFramedPhoto(input: {
  mediaId: string;
  storageKey: string;
  previewKey: string | null;
  framedKey: string | null;
  fileSize: number;
  guestName: string | null;
  frameKind: string;
  frameKey: string | null;
}) {
  if (input.frameKind === "custom" && !input.frameKey) return null;
  const stamp = frameStamp(input.frameKind, input.frameKey);
  const destination = framedObjectKey(input.storageKey, stamp);
  if (destination === input.storageKey) {
    throw new Error("Framed photo must not replace the original");
  }
  if (input.framedKey === destination) return destination;

  const sourceKey =
    input.fileSize <= 12 * 1024 * 1024
      ? input.storageKey
      : (input.previewKey ?? previewStorageKey(input.storageKey));
  const source = await readObject(sourceKey);
  if (!source) return null;

  const rotated = sharp(source).rotate();
  const meta = await rotated.metadata();
  const width = meta.width ?? 1080;
  const height = meta.height ?? 1080;
  const overlays: sharp.OverlayOptions[] = [];

  if (input.frameKind === "custom" && input.frameKey) {
    const frameBytes = await readObject(input.frameKey);
    if (!frameBytes) return null;
    const frame = await sharp(frameBytes).resize(width, height, { fit: "fill" }).png().toBuffer();
    overlays.push({ input: frame, top: 0, left: 0 });
  } else {
    overlays.push({
      input: templateOverlay(width, height, input.guestName || "Guest"),
      top: 0,
      left: 0,
    });
  }

  const output = await sharp(source)
    .rotate()
    .composite(overlays)
    .jpeg({ quality: 84, mozjpeg: true })
    .toBuffer();

  await r2.send(
    new PutObjectCommand({
      Bucket: R2_BUCKET,
      Key: destination,
      Body: output,
      ContentType: "image/jpeg",
    })
  );
  await db.update(media).set({ framedKey: destination }).where(eq(media.id, input.mediaId));
  return destination;
}
