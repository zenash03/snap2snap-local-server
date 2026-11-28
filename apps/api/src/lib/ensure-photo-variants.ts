import { eq } from "drizzle-orm";
import type { Context } from "hono";
import { db } from "@app/shared/db";
import { media } from "@app/shared/schema";
import { deleteMediaObjects } from "./media-storage.js";
import { generatePhotoVariants, isPhotoMime } from "./media-thumbnail.js";
import { scheduleBackground } from "./schedule-background.js";

export type PhotoVariantRow = {
  id: string;
  storageKey: string;
  mimeType: string;
  type: string;
  thumbnailKey: string | null;
  previewKey: string | null;
};

export async function ensurePhotoVariants(input: PhotoVariantRow) {
  if (input.type !== "photo" && !isPhotoMime(input.mimeType)) return null;
  if (input.thumbnailKey && input.previewKey) {
    return { thumbnailKey: input.thumbnailKey, previewKey: input.previewKey };
  }

  const variants = await generatePhotoVariants(input.storageKey);
  if (variants.originalMissing) {
    try {
      await deleteMediaObjects({
        storageKey: input.storageKey,
        thumbnailKey: input.thumbnailKey,
        previewKey: input.previewKey,
      });
    } catch (err) {
      console.error("Failed to remove orphaned media from R2", input.storageKey, err);
    }
    await db.delete(media).where(eq(media.id, input.id));
    return null;
  }
  if (!variants.thumbnailKey && !variants.previewKey) return null;

  const next = {
    thumbnailKey: variants.thumbnailKey ?? input.thumbnailKey,
    previewKey: variants.previewKey ?? input.previewKey,
  };
  await db.update(media).set(next).where(eq(media.id, input.id));
  return next;
}

export function schedulePhotoVariantsIfNeeded(c: Context, row: PhotoVariantRow) {
  if (row.type !== "photo" && !isPhotoMime(row.mimeType)) return;
  if (row.thumbnailKey && row.previewKey) return;
  scheduleBackground(
    c,
    ensurePhotoVariants(row).catch((error) => {
      console.error("ensurePhotoVariants failed", row.storageKey, error);
    })
  );
}
