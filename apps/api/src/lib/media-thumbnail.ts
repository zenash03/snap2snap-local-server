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

export function isR2MissingKeyError(error: unknown) {
  if (!(error instanceof Error) && (typeof error !== "object" || error === null)) {
    return false;
  }
  const record = error as { name?: string; Code?: string; $metadata?: { httpStatusCode?: number } };
  if (record.name === "NoSuchKey" || record.Code === "NoSuchKey") return true;
  return record.$metadata?.httpStatusCode === 404;
}

async function readOriginalBytes(storageKey: string) {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const object = await r2.send(
        new GetObjectCommand({
          Bucket: R2_BUCKET,
          Key: storageKey,
        })
      );
      if (!object.Body) return null;
      return Buffer.from(await object.Body.transformToByteArray());
    } catch (err) {
      if (isR2MissingKeyError(err)) return null;
      lastError = err;
      if (attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 350 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

function resizeToJpeg(bytes: Buffer, maxWidth: number, quality: number) {
  return sharp(bytes, { failOn: "none" })
    .rotate()
    .resize({ width: maxWidth, withoutEnlargement: true })
    .jpeg({ quality, mozjpeg: true })
    .toBuffer();
}

export async function generatePhotoVariants(storageKey: string): Promise<{
  thumbnailKey: string | null;
  previewKey: string | null;
  originalMissing: boolean;
}> {
  try {
    const bytes = await readOriginalBytes(storageKey);
    if (!bytes?.length) {
      return { thumbnailKey: null, previewKey: null, originalMissing: bytes === null };
    }

    const [thumb, preview] = await Promise.all([
      resizeToJpeg(bytes, THUMB_MAX_WIDTH, 80),
      resizeToJpeg(bytes, PREVIEW_MAX_WIDTH, 82),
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

    return { thumbnailKey, previewKey, originalMissing: false };
  } catch (err) {
    if (!isR2MissingKeyError(err)) {
      console.error("Photo variant generation failed", storageKey, err);
    }
    return {
      thumbnailKey: null,
      previewKey: null,
      originalMissing: isR2MissingKeyError(err),
    };
  }
}

/** @deprecated Prefer generatePhotoVariants */
export async function generatePhotoThumbnail(storageKey: string): Promise<string | null> {
  const { thumbnailKey, originalMissing: _om } = await generatePhotoVariants(storageKey);
  return thumbnailKey;
}
