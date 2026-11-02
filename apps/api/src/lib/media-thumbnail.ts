import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";
import { r2, R2_BUCKET } from "./r2.js";

const THUMB_MAX_WIDTH = 640;
const PREVIEW_MAX_WIDTH = 1280;

export function thumbnailStorageKey(storageKey: string) {
  return `${storageKey}.thumb.jpg`;
}

export function previewStorageKey(storageKey: string) {
  return `${storageKey}.preview.jpg`;
}

export function isPhotoMime(mimeType: string) {
  return mimeType.startsWith("image/");
}

export async function generatePhotoVariants(storageKey: string): Promise<{
  thumbnailKey: string | null;
  previewKey: string | null;
}> {
  try {
    const object = await r2.send(
      new GetObjectCommand({
        Bucket: R2_BUCKET,
        Key: storageKey,
      })
    );

    if (!object.Body) return { thumbnailKey: null, previewKey: null };

    const bytes = Buffer.from(await object.Body.transformToByteArray());
    const base = sharp(bytes).rotate();

    const [thumb, preview] = await Promise.all([
      base
        .clone()
        .resize({ width: THUMB_MAX_WIDTH, withoutEnlargement: true })
        .jpeg({ quality: 80, mozjpeg: true })
        .toBuffer(),
      base
        .clone()
        .resize({ width: PREVIEW_MAX_WIDTH, withoutEnlargement: true })
        .jpeg({ quality: 82, mozjpeg: true })
        .toBuffer(),
    ]);

    const thumbnailKey = thumbnailStorageKey(storageKey);
    const previewKey = previewStorageKey(storageKey);

    await Promise.all([
      r2.send(
        new PutObjectCommand({
          Bucket: R2_BUCKET,
          Key: thumbnailKey,
          Body: thumb,
          ContentType: "image/jpeg",
        })
      ),
      r2.send(
        new PutObjectCommand({
          Bucket: R2_BUCKET,
          Key: previewKey,
          Body: preview,
          ContentType: "image/jpeg",
        })
      ),
    ]);

    return { thumbnailKey, previewKey };
  } catch (err) {
    console.error("Photo variant generation failed", storageKey, err);
    return { thumbnailKey: null, previewKey: null };
  }
}

/** @deprecated Prefer generatePhotoVariants */
export async function generatePhotoThumbnail(storageKey: string): Promise<string | null> {
  const { thumbnailKey } = await generatePhotoVariants(storageKey);
  return thumbnailKey;
}
