import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { media } from "@app/shared/schema";
import { previewStorageKey, thumbnailStorageKey } from "./media-thumbnail.js";
import { r2, R2_BUCKET, SIGNED_URL_EXPIRES_IN } from "./r2.js";

type MediaRow = typeof media.$inferSelect;

const GALLERY_URL_EXPIRES_IN = SIGNED_URL_EXPIRES_IN;

async function signedKey(key: string) {
  return getSignedUrl(
    r2,
    new GetObjectCommand({ Bucket: R2_BUCKET, Key: key }),
    { expiresIn: GALLERY_URL_EXPIRES_IN }
  );
}

function isPhotoRow(row: Pick<MediaRow, "type" | "mimeType">) {
  return row.type === "photo" || row.mimeType.startsWith("image/");
}

export async function mediaGalleryUrls(
  row: Pick<MediaRow, "storageKey" | "thumbnailKey" | "previewKey" | "type" | "mimeType">
) {
  const url = await signedKey(row.storageKey);

  if (!isPhotoRow(row)) {
    return { url, thumbnailUrl: url, previewUrl: url };
  }

  const thumbKey = row.thumbnailKey ?? thumbnailStorageKey(row.storageKey);
  const previewKey = row.previewKey ?? previewStorageKey(row.storageKey);

  const [thumbnailUrl, previewUrl] = await Promise.all([
    signedKey(thumbKey),
    signedKey(previewKey),
  ]);

  return { url, thumbnailUrl, previewUrl };
}

type MediaExtras = {
  status?: string;
  likesCount?: number | null;
  liked?: boolean;
};

export async function presentGalleryMedia(row: MediaRow, extras: MediaExtras = {}) {
  const { url, thumbnailUrl, previewUrl } = await mediaGalleryUrls(row);

  return {
    id: row.id,
    storageKey: row.storageKey,
    type: row.type,
    mimeType: row.mimeType,
    fileSize: row.fileSize,
    guestName: row.guestName,
    caption: row.caption,
    createdAt: row.createdAt.toISOString(),
    url,
    thumbnailUrl,
    previewUrl,
    ...extras,
  };
}

export async function presentGuestMedia(
  row: MediaRow,
  options?: { allowDownload?: boolean }
) {
  const { url, thumbnailUrl, previewUrl } = await mediaGalleryUrls(row);
  const allowDownload = options?.allowDownload !== false;
  const photo = isPhotoRow(row);

  return {
    id: row.id,
    type: row.type,
    mimeType: row.mimeType,
    guestName: row.guestName,
    caption: row.caption,
    createdAt: row.createdAt?.toISOString(),
    url: allowDownload || !photo ? url : previewUrl,
    thumbnailUrl,
    previewUrl,
    status: row.status,
  };
}

export async function presentAdminMedia(row: {
  id: string;
  type: MediaRow["type"];
  mimeType: string;
  fileSize: number;
  guestName: string | null;
  caption: string | null;
  status: string;
  createdAt: Date | null;
  storageKey: string;
  thumbnailKey: string | null;
  previewKey: string | null;
}) {
  const { url, thumbnailUrl, previewUrl } = await mediaGalleryUrls(row);

  return {
    id: row.id,
    type: row.type,
    mimeType: row.mimeType,
    fileSize: row.fileSize,
    guestName: row.guestName,
    caption: row.caption,
    status: row.status,
    createdAt: row.createdAt?.toISOString() ?? null,
    url,
    thumbnailUrl,
    previewUrl,
  };
}
