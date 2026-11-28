import { DeleteObjectCommand, DeleteObjectsCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { isR2MissingKeyError, previewStorageKey, thumbnailStorageKey } from "./media-thumbnail.js";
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
  brandedKey?: string | null;
}) {
  const thumbKey = item.thumbnailKey ?? thumbnailStorageKey(item.storageKey);
  const previewKey = item.previewKey ?? previewStorageKey(item.storageKey);
  const keys = new Set<string>();
  if (thumbKey && thumbKey !== item.storageKey) keys.add(thumbKey);
  if (previewKey && previewKey !== item.storageKey) keys.add(previewKey);
  if (item.framedKey && item.framedKey !== item.storageKey) keys.add(item.framedKey);
  if (item.brandedKey && item.brandedKey !== item.storageKey) keys.add(item.brandedKey);

  for (const key of keys) {
    try {
      await deleteR2Object(key);
    } catch (err) {
      if (isR2MissingKeyError(err)) continue;
      console.error("Failed to delete media object from R2", key, err);
      throw err;
    }
  }

  try {
    await deleteR2Object(item.storageKey);
  } catch (err) {
    if (isR2MissingKeyError(err)) return;
    console.error("Failed to delete media object from R2", item.storageKey, err);
    throw err;
  }
}

export async function purgeR2Prefix(prefix: string): Promise<{ deleted: number }> {
  const keys: string[] = [];
  let continuationToken: string | undefined;

  do {
    const page = await r2.send(
      new ListObjectsV2Command({
        Bucket: R2_BUCKET,
        Prefix: prefix,
        ContinuationToken: continuationToken,
      })
    );
    for (const object of page.Contents ?? []) {
      if (object.Key) keys.push(object.Key);
    }
    continuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (continuationToken);

  if (keys.length === 0) return { deleted: 0 };

  let deleted = 0;
  for (let offset = 0; offset < keys.length; offset += 1000) {
    const batch = keys.slice(offset, offset + 1000);
    const result = await r2.send(
      new DeleteObjectsCommand({
        Bucket: R2_BUCKET,
        Delete: {
          Objects: batch.map((Key) => ({ Key })),
          Quiet: true,
        },
      })
    );
    deleted += result.Deleted?.length ?? batch.length;
  }

  return { deleted };
}
