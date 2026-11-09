"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircleIcon,
  ImagesIcon,
  VideoCameraIcon,
  XIcon,
} from "@phosphor-icons/react";
import { showErrorAlert, ApiError } from "@/lib/api";
import { apiFetchWithRetry, reportClientLog } from "@/lib/api-fetch-retry";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GuestCameraCapture } from "@/components/guest-camera-capture";
import { guestTheme } from "@/lib/guest-theme";
import { looksLikeMedia, prepareUploadFile } from "@/lib/prepare-upload-files";
import { cn } from "@/lib/utils";

/** Max files a guest can have queued in the popup at once. */
const MAX_QUEUE = 10;
const ACCEPT = "image/*,video/*,.heic,.heif";

type UploadItem = {
  id: string;
  file: File;
  previewUrl: string | null;
  caption: string;
  status: "preparing" | "queued" | "uploading" | "done" | "error";
  progress: number;
  error?: string;
};

type GuestUploadDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug: string;
  guestId: string;
  guestName: string;
  uploadsEnabled: boolean;
  closedMessage?: string;
  povEnabled: boolean;
  povMaxPerGuest: number;
  requireMediaApproval?: boolean;
  light: boolean;
  framePreviewUrl?: string | null;
  /** Called after at least one file finished uploading. */
  onUploaded: () => void;
};

let seq = 0;
const nextId = () => `u${Date.now()}-${seq++}`;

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

export function GuestUploadDialog({
  open,
  onOpenChange,
  slug,
  guestId,
  guestName,
  uploadsEnabled,
  closedMessage,
  povEnabled,
  povMaxPerGuest,
  requireMediaApproval = false,
  light,
  framePreviewUrl = null,
  onUploaded,
}: GuestUploadDialogProps) {
  const t = guestTheme(light);
  const inputRef = useRef<HTMLInputElement>(null);
  const urlsRef = useRef<Set<string>>(new Set());
  const [items, setItems] = useState<UploadItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const povLimited = povEnabled && povMaxPerGuest > 0;
  const queueLimit = povLimited ? Math.min(MAX_QUEUE, povMaxPerGuest) : MAX_QUEUE;
  const queueFull = items.length >= queueLimit;
  const preparing = items.some((i) => i.status === "preparing");
  const queue = items.filter((i) => i.status === "queued" || i.status === "error");
  const retryOnly = queue.length > 0 && queue.every((i) => i.status === "error");

  useEffect(() => {
    const urls = urlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  useEffect(() => {
    if (open) setSuccess(null);
  }, [open]);

  const patch = (id: string, changes: Partial<UploadItem>) =>
    setItems((prev) => prev.map((u) => (u.id === id ? { ...u, ...changes } : u)));

  const revoke = (url: string | null) => {
    if (!url) return;
    URL.revokeObjectURL(url);
    urlsRef.current.delete(url);
  };

  const removeItem = (id: string) => {
    revoke(items.find((i) => i.id === id)?.previewUrl ?? null);
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const addFiles = async (incoming: File[]) => {
    if (!incoming.length) return;
    setSuccess(null);

    const media = incoming.filter(looksLikeMedia);
    const room = Math.max(0, queueLimit - items.length);
    const accepted = media.slice(0, room);

    const messages: string[] = [];
    if (media.length < incoming.length) messages.push("Only photos and videos can be added.");
    if (media.length > accepted.length) {
      messages.push(`You can add up to ${queueLimit} files at a time.`);
    }
    setNotice(messages.length ? messages.join(" ") : null);
    if (!accepted.length) return;

    const placeholders: UploadItem[] = accepted.map((file) => ({
      id: nextId(),
      file,
      previewUrl: null,
      caption: "",
      status: "preparing",
      progress: 0,
    }));
    setItems((prev) => [...prev, ...placeholders]);

    // One at a time: HEIC conversion is memory-heavy on phones.
    for (const ph of placeholders) {
      try {
        const prepared = await prepareUploadFile(ph.file);
        const previewUrl = prepared.type.startsWith("image/")
          ? URL.createObjectURL(prepared)
          : null;
        if (previewUrl) urlsRef.current.add(previewUrl);
        patch(ph.id, { file: prepared, previewUrl, status: "queued" });
      } catch (err) {
        setItems((prev) => prev.filter((i) => i.id !== ph.id));
        setNotice(err instanceof Error ? err.message : "Couldn't read this file.");
      }
    }
  };

  const uploadOne = async (item: UploadItem) => {
    const { file } = item;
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
      await putWithProgress(uploadUrl, file, contentType, (progress) =>
        patch(item.id, { progress, status: "uploading" })
      );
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
          caption: item.caption || undefined,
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
  };

  const handleUpload = async () => {
    if (!uploadsEnabled || queue.length === 0 || uploading || preparing) return;

    if (povLimited && !guestId) {
      showErrorAlert("Guest identity is required before uploading in POV mode.");
      return;
    }

    setUploading(true);
    setNotice(null);
    setSuccess(null);

    const batch = queue;
    const doneIds = new Set<string>();

    // Each file is independent: one failure no longer aborts (or re-sends) the others.
    for (const item of batch) {
      patch(item.id, { status: "uploading", progress: 0, error: undefined });
      try {
        await uploadOne(item);
        doneIds.add(item.id);
        patch(item.id, { status: "done", progress: 100 });
      } catch (err) {
        console.error(err);
        patch(item.id, {
          status: "error",
          error: err instanceof Error && err.message ? err.message : "Upload failed.",
        });
      }
    }

    setUploading(false);
    const failed = batch.length - doneIds.size;

    if (doneIds.size > 0) {
      batch.filter((b) => doneIds.has(b.id)).forEach((b) => revoke(b.previewUrl));
      setItems((prev) => prev.filter((i) => !doneIds.has(i.id)));
      onUploaded();
    }

    if (failed === 0) {
      setSuccess(
        requireMediaApproval
          ? "Uploaded. They will show in the album after the organizer approves them."
          : "Uploaded. Your files are now in the album."
      );
    } else {
      setNotice(
        doneIds.size > 0
          ? `${doneIds.size} uploaded, ${failed} failed. Retry the failed ones below.`
          : "Upload failed. The reason is shown under each file."
      );
    }
  };

  const handleOpenChange = (next: boolean) => {
    if (!next && uploading) return;
    onOpenChange(next);
  };

  const primaryLabel = uploading
    ? "Uploading…"
    : preparing
      ? "Preparing…"
      : retryOnly
        ? `Retry ${queue.length}`
        : queue.length > 0
          ? `Upload ${queue.length}`
          : "Upload";

  const showDone = Boolean(success) && items.length === 0;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className={cn(
          "flex max-h-[88vh] w-[calc(100vw-2rem)] max-w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-lg",
          t.dialog
        )}
      >
        <DialogHeader className="px-5 pb-3 pt-5 text-left">
          <DialogTitle className="pr-8 text-lg font-bold tracking-tight">
            Add to album
          </DialogTitle>
          <p className={cn("text-xs", t.muted)}>
            Photos and videos from your camera or your library.
          </p>
        </DialogHeader>

        <div
          className={cn(
            "min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pb-5",
            dragging && "bg-primary/10"
          )}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (!uploading) void addFiles(Array.from(e.dataTransfer.files));
          }}
        >
          {!uploadsEnabled ? (
            <p className={cn("py-6 text-center text-sm", t.muted)}>
              {closedMessage ?? "Uploads are currently turned off for this event."}
            </p>
          ) : (
            <>
              {success && (
                <div className={cn("flex items-start gap-2.5 rounded-2xl border p-3.5 text-sm", t.soft)}>
                  <CheckCircleIcon weight="fill" className="mt-0.5 size-5 shrink-0 text-green-500" />
                  <p>{success}</p>
                </div>
              )}

              {notice && (
                <p className="rounded-2xl bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-500">
                  {notice}
                </p>
              )}

              {povLimited && (
                <p className={cn("rounded-2xl border px-3.5 py-2.5 text-xs", t.soft, t.muted)}>
                  POV mode: each guest can upload up to{" "}
                  <span className="font-semibold text-inherit">
                    {povMaxPerGuest} photo{povMaxPerGuest === 1 ? "" : "s"}
                  </span>
                  . Think like a disposable camera.
                </p>
              )}

              <div className="space-y-2.5">
                <GuestCameraCapture
                  active={open}
                  light={light}
                  framePreviewUrl={framePreviewUrl}
                  disabled={uploading || queueFull}
                  onCapture={(file) => void addFiles([file])}
                />

                <Button
                  type="button"
                  variant="outline"
                  className={cn("h-12 w-full rounded-2xl border text-sm font-semibold sm:h-14 sm:text-base", t.tileBtn)}
                  disabled={uploading || queueFull}
                  onClick={() => inputRef.current?.click()}
                >
                  <ImagesIcon weight="bold" className="size-4 sm:size-5" />
                  Choose from library
                </Button>
                <input
                  ref={inputRef}
                  type="file"
                  multiple
                  accept={ACCEPT}
                  className="sr-only"
                  onChange={(e) => {
                    void addFiles(Array.from(e.target.files ?? []));
                    e.target.value = "";
                  }}
                />

                <p className={cn("text-center text-xs", t.muted)}>
                  {queueFull
                    ? `Limit reached (${queueLimit}). Upload these first to add more.`
                    : "JPG, PNG, HEIC, MP4, MOV, WebM. You can also drop files here."}
                </p>
              </div>

              {items.length > 0 && (
                <div className="space-y-2.5">
                  <p className="text-sm font-semibold">
                    {items.length} of {queueLimit} selected
                  </p>
                  <ul className="space-y-2.5">
                    {items.map((item) => (
                      <li
                        key={item.id}
                        className={cn("flex gap-3 rounded-2xl border p-2.5", t.soft)}
                      >
                        <div className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-black/40">
                          {item.previewUrl ? (
                            <>
                              <img src={item.previewUrl} alt="" className="size-full object-cover" />
                              {framePreviewUrl && item.file.type.startsWith("image/") && (
                                <img src={framePreviewUrl} alt="" className="pointer-events-none absolute inset-0 size-full object-cover" />
                              )}
                            </>
                          ) : item.status === "preparing" ? (
                            <span className="px-1 text-center text-[10px] text-white/70">
                              Converting…
                            </span>
                          ) : (
                            <VideoCameraIcon className="size-6 text-white/70" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="truncate font-medium">{item.file.name}</span>
                            <span className={cn("shrink-0 text-[11px]", t.muted)}>
                              {item.status === "preparing" && "Preparing"}
                              {item.status === "queued" && "Ready"}
                              {item.status === "uploading" && `${item.progress}%`}
                              {item.status === "done" && "Done"}
                              {item.status === "error" && "Failed"}
                            </span>
                          </div>

                          <input
                            className={cn(
                              "h-9 w-full rounded-lg border px-3 text-xs outline-none focus:ring-2",
                              t.input
                            )}
                            placeholder="Add a caption (optional)"
                            value={item.caption}
                            disabled={uploading || item.status === "preparing"}
                            onChange={(e) => patch(item.id, { caption: e.target.value })}
                          />

                          {item.status === "uploading" && (
                            <div className="h-1 overflow-hidden rounded-full bg-white/10">
                              <div
                                className={cn("h-full rounded-full transition-[width]", t.progress)}
                                style={{ width: `${item.progress}%` }}
                              />
                            </div>
                          )}

                          {item.status === "error" && item.error && (
                            <p className="text-[11px] text-red-400">{item.error}</p>
                          )}
                        </div>

                        <button
                          type="button"
                          aria-label={`Remove ${item.file.name}`}
                          disabled={uploading || item.status === "preparing"}
                          onClick={() => removeItem(item.id)}
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-full transition disabled:opacity-30",
                            t.muted,
                            "hover:bg-white/10"
                          )}
                        >
                          <XIcon weight="bold" className="size-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>

        <DialogFooter
          className={cn("flex-row items-center justify-end gap-2 border-t px-5 py-4", t.line)}
        >
          {showDone ? (
            <Button
              type="button"
              className={cn("h-12 rounded-full px-8 text-sm font-bold", t.cta)}
              onClick={() => onOpenChange(false)}
            >
              Done
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="ghost"
                className="h-12 rounded-full px-5 text-sm"
                disabled={uploading}
                onClick={() => onOpenChange(false)}
              >
                Close
              </Button>
              {uploadsEnabled && (
                <Button
                  type="button"
                  className={cn("h-12 rounded-full px-8 text-sm font-bold", t.cta)}
                  disabled={queue.length === 0 || uploading || preparing}
                  onClick={() => void handleUpload()}
                >
                  {primaryLabel}
                </Button>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}