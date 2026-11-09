import { DeleteObjectCommand } from "@aws-sdk/client-s3";
import { previewStorageKey, thumbnailStorageKey } from "./media-thumbnail.js";
import { r2, R2_BUCKET } from "./r2.js";

export async function deleteR2Object(key: string) {
  await r2.send(
    new DeleteObjectCommand({
      Bucket: R2_BUCKET,
      Key: key,
    })
  );
}

export async function deleteMediaObjects(item: {
  storageKey: string;
  thumbnailKey: string | null;
  previewKey?: string | null;
  framedKey?: string | null;
}) {
  try {
    await deleteR2Object(item.storageKey);
  } catch (err) {
    console.error("Failed to delete media object from R2", item.storageKey, err);
    throw err;
  }

  const thumbKey = item.thumbnailKey ?? thumbnailStorageKey(item.storageKey);
  if (thumbKey !== item.storageKey) {
    try {
      await deleteR2Object(thumbKey);
    } catch (err) {
      console.error("Failed to delete thumbnail from R2", thumbKey, err);
    }
  }

  if (item.framedKey && item.framedKey !== item.storageKey) {
    try {
      await deleteR2Object(item.framedKey);
    } catch (err) {
      console.error("Failed to delete framed photo from R2", item.framedKey, err);
    }
  }

  const previewKey = item.previewKey ?? previewStorageKey(item.storageKey);
  if (previewKey !== item.storageKey && previewKey !== thumbKey) {
    try {
      await deleteR2Object(previewKey);
    } catch (err) {
      console.error("Failed to delete preview from R2", previewKey, err);
    }
  }
}
