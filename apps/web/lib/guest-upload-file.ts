import { ApiError } from "@/lib/api";
import { apiFetchWithRetry, reportClientLog } from "@/lib/api-fetch-retry";

function putWithProgress(
  url: string,
  file: File,
  contentType: string,
  onProgress: (percent: number) => void
) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`Storage rejected the file (status ${xhr.status}).`));
    };
    xhr.onerror = () => reject(new Error("Network error while uploading."));
    xhr.onabort = () => reject(new Error("Upload was cancelled."));
    xhr.send(file);
  });
}

export type GuestUploadInput = {
  slug: string;
  file: File;
  guestName?: string;
  guestId?: string;
  caption?: string;
  onProgress?: (percent: number) => void;
};

/** Presign → PUT to storage → register with the event. Used by the upload popup and the collage studio. */
export async function uploadGuestFile({
  slug,
  file,
  guestName,
  guestId,
  caption,
  onProgress,
}: GuestUploadInput) {
  const contentType = file.type || "application/octet-stream";

  let presign: { uploadUrl: string; key: string; uploadToken: string };
  try {
    presign = await apiFetchWithRetry(`/e/${slug}/upload-url`, {
      method: "POST",
      body: JSON.stringify({ contentType, fileSize: file.size }),
    });
  } catch (err) {
    reportClientLog({
      category: "guest_upload",
      eventSlug: slug,
      step: "presign",
      statusCode: err instanceof ApiError ? err.status : undefined,
      message: err instanceof Error ? err.message : "Presign failed",
    });
    throw err;
  }

  const { uploadUrl, key, uploadToken } = presign;

  try {
    await putWithProgress(uploadUrl, file, contentType, (progress) => onProgress?.(progress));
  } catch (err) {
    reportClientLog({
      category: "guest_upload",
      eventSlug: slug,
      step: "storage",
      message: err instanceof Error ? err.message : "Storage upload failed",
    });
    throw err;
  }

  try {
    await apiFetchWithRetry(`/e/${slug}/media`, {
      method: "POST",
      body: JSON.stringify({
        key,
        contentType,
        fileSize: file.size,
        uploadToken,
        guestName: guestName || undefined,
        guestId: guestId || undefined,
        caption: caption || undefined,
      }),
    });
  } catch (err) {
    reportClientLog({
      category: "guest_upload",
      eventSlug: slug,
      step: "register",
      statusCode: err instanceof ApiError ? err.status : undefined,
      message: err instanceof Error ? err.message : "Register media failed",
    });
    throw err;
  }
}
