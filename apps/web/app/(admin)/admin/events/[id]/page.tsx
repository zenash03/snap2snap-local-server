"use client";

import { FormEvent, useCallback, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Copy, Download, ExternalLink, LayoutTemplate, Trash2 } from "lucide-react";
import { saveAs } from "file-saver";
import {
  API_URL,
  ApiError,
  apiFetch,
  apiFetchBlobWithProgress,
  reportApiError,
  showErrorAlert,
  showSuccessToast,
} from "@/lib/api";
import { formatStorageSize, formatWhen, organizerLabel } from "@/lib/admin-format";
import { LazyGalleryPhoto, GalleryViewPhoto, LazyVideo } from "@/components/lazy-media";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { LoadingIndicator } from "@/components/loading-indicator";
import { useAdminDetailLoad } from "@/lib/use-admin-list-load";
import { useBaseWebUrl } from "@/lib/use-base-web-url";
import { enqueueDownloads } from "@/lib/download-queue";
import {
  QrDownloadDialog,
  type QrDownloadOptions,
} from "@/components/qr-download-dialog";
import { renderQrCard } from "@/lib/qr-card-renderer";

type MediaItem = {
  id: string;
  type: "photo" | "video";
  mimeType?: string;
  fileSize: number;
  guestName: string | null;
  caption: string | null;
  status: string;
  createdAt: string;
  url: string | null;
  thumbnailUrl?: string | null;
  previewUrl?: string | null;
};

function fileLabel(item: { id: string; mimeType?: string; guestName: string | null; caption: string | null }) {
  const ext = (item.mimeType ?? "application/octet-stream").split("/")[1]?.split("+")[0] || "bin";
  const raw = item.guestName || item.caption?.slice(0, 20) || "upload";
  const base = raw.replace(/[^\w.-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || "upload";
  return `${base}-${item.id.slice(0, 8)}.${ext}`;
}

type EventDetail = {
  event: {
    id: string;
    name: string;
    slug: string;
    category: string;
    eventDate: string | null;
    plan: "free" | "premium" | "pro";
    paymentStatus: string;
    uploadsEnabled: boolean;
    maxMediaCount: number;
    createdAt: string;
    organizerId: string;
    organizerName: string | null;
    organizerEmail: string;
  };
  usage: {
    bytes: number;
    photoCount: number;
    videoCount: number;
    contributorCount: number;
    mediaCount: number;
  };
  media: MediaItem[];
};

const PAGE_SIZE = 12;

export default function AdminEventDetailPage() {
  const params = useParams<{ id: string }>();
  const [detail, setDetail] = useState<EventDetail | null>(null);
  const [page, setPage] = useState(0);
  const [plan, setPlan] = useState<"free" | "premium" | "pro">("free");
  const [saving, setSaving] = useState(false);
  const [qrDialogOpen, setQrDialogOpen] = useState(false);
  const [downloadingQr, setDownloadingQr] = useState(false);
  const [copied, setCopied] = useState<"album" | "show" | null>(null);
  const [preview, setPreview] = useState<MediaItem | null>(null);
  const [selected, setSelected] = useState<Record<string, MediaItem>>({});
  const [deleting, setDeleting] = useState(false);
  const baseWebUrl = useBaseWebUrl();

  const onSuccess = useCallback((result: EventDetail) => {
    setDetail(result);
    setPlan(result.event.plan);
  }, []);

  const loading = useAdminDetailLoad({
    path: `/admin/events/${params.id}?limit=${PAGE_SIZE}&offset=${page * PAGE_SIZE}`,
    deps: [params.id, page],
    onSuccess,
    errorMessage: "Failed to load this event.",
  });

  const savePlan = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await apiFetch(`/admin/events/${params.id}`, {
        method: "PATCH",
        body: JSON.stringify({ plan }),
      });
      setDetail((current) =>
        current
          ? {
              ...current,
              event: {
                ...current.event,
                plan,
                paymentStatus: plan === "free" ? "free" : "paid",
              },
            }
          : current
      );
      showSuccessToast("Plan updated");
    } catch (err) {
      reportApiError(err, "Failed to update the plan.");
    } finally {
      setSaving(false);
    }
  };

  const copyLink = async (url: string, kind: "album" | "show") => {
    await navigator.clipboard.writeText(url);
    setCopied(kind);
    window.setTimeout(() => setCopied((current) => (current === kind ? null : current)), 2000);
  };

  const downloadQr = async () => {
    if (!detail || downloadingQr) return;
    setDownloadingQr(true);
    try {
      const blob = await apiFetchBlobWithProgress(
        `/qr/${detail.event.slug}?origin=${encodeURIComponent(baseWebUrl)}&download=1`
      );
      saveAs(blob, `${detail.event.slug}-qr.png`);
    } catch (err) {
      reportApiError(err, "Failed to download QR code");
    } finally {
      setDownloadingQr(false);
    }
  };

  const downloadInvitation = async ({ layout, greeting }: QrDownloadOptions) => {
    if (!detail) return;
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = `${API_URL}/qr/${detail.event.slug}?origin=${encodeURIComponent(baseWebUrl)}`;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Failed to load QR image"));
      });
      const dataUrl = await renderQrCard({
        layout,
        eventName: detail.event.name,
        eventDate: detail.event.eventDate,
        greeting,
        qrImage: img,
      });
      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = `${detail.event.slug}-invitation-${layout}.png`;
      link.click();
    } catch (err) {
      reportApiError(err, "Failed to download invitation");
    } finally {
      setQrDialogOpen(false);
    }
  };

  const selectedItems = Object.values(selected);
  const pageIds = detail?.media.map((item) => item.id) ?? [];
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selected[id]);

  const toggleItem = (item: MediaItem) => {
    setSelected((current) => {
      const next = { ...current };
      if (next[item.id]) delete next[item.id];
      else next[item.id] = item;
      return next;
    });
  };

  const togglePage = () => {
    if (!detail) return;
    setSelected((current) => {
      const next = { ...current };
      if (allPageSelected) {
        for (const item of detail.media) delete next[item.id];
      } else {
        for (const item of detail.media) next[item.id] = item;
      }
      return next;
    });
  };

  const loadOriginal = async (eventId: string, item: MediaItem, onProgress: (percent: number) => void) => {
    try {
      return await apiFetchBlobWithProgress(
        `/admin/events/${eventId}/media/${item.id}/download`,
        {},
        onProgress
      );
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 404 || !item.url) throw error;
    }

    const res = await fetch("/api/admin-media-file", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: item.url }),
    });
    if (!res.ok) throw new ApiError(res.status, "Download failed");
    return res.blob();
  };

  const queueFiles = (eventId: string, files: MediaItem[], label: string, zipName?: string) => {
    enqueueDownloads({
      label,
      zipName,
      files: files.map((item) => ({
        name: fileLabel(item),
        load: (onProgress: (percent: number) => void) => loadOriginal(eventId, item, onProgress),
      })),
    });
  };

  const downloadSelected = () => {
    if (!detail || selectedItems.length === 0) return;
    queueFiles(
      detail.event.id,
      selectedItems,
      `${detail.event.name} · ${selectedItems.length} selected`,
      selectedItems.length > 1 ? `${detail.event.slug}-selected.zip` : undefined
    );
  };

  const downloadEventZip = async () => {
    if (!detail) return;
    try {
      const collected: MediaItem[] = [];
      const limit = 60;
      let offset = 0;
      while (collected.length < 5000) {
        const page = await apiFetch<EventDetail>(
          `/admin/events/${detail.event.id}?limit=${limit}&offset=${offset}`
        );
        collected.push(...page.media);
        offset += page.media.length;
        if (page.media.length < limit || offset >= page.usage.mediaCount) break;
      }
      if (collected.length === 0) {
        showErrorAlert("This event has no photos or videos to download.");
        return;
      }
      queueFiles(
        detail.event.id,
        collected,
        `${detail.event.name} · ${collected.length} files`,
        collected.length > 1 ? `${detail.event.slug}.zip` : undefined
      );
    } catch (err) {
      reportApiError(err, "Failed to start the event download.");
    }
  };

  const deleteSelected = async () => {
    if (!detail || selectedItems.length === 0 || deleting) return;
    if (!window.confirm(`Delete ${selectedItems.length} selected upload${selectedItems.length === 1 ? "" : "s"}?`)) return;
    const ids = selectedItems.map((item) => item.id);
    setDeleting(true);
    try {
      const result = await apiFetch<{ deleted: string[]; failed: string[] }>(
        `/admin/events/${detail.event.id}/media/delete`,
        { method: "POST", body: JSON.stringify({ ids }) }
      );
      const removed = new Set(result.deleted);
      const gone = selectedItems.filter((item) => removed.has(item.id));
      setDetail((current) => {
        if (!current) return current;
        return {
          ...current,
          media: current.media.filter((item) => !removed.has(item.id)),
          usage: {
            ...current.usage,
            mediaCount: Math.max(0, current.usage.mediaCount - gone.length),
            photoCount: Math.max(0, current.usage.photoCount - gone.filter((item) => item.type === "photo").length),
            videoCount: Math.max(0, current.usage.videoCount - gone.filter((item) => item.type === "video").length),
            bytes: Math.max(0, current.usage.bytes - gone.reduce((sum, item) => sum + item.fileSize, 0)),
          },
        };
      });
      setSelected((current) => {
        const next = { ...current };
        for (const id of result.deleted) delete next[id];
        return next;
      });
      if (result.failed.length > 0) {
        showErrorAlert(`${result.failed.length} file${result.failed.length === 1 ? "" : "s"} could not be deleted.`);
      } else {
        showSuccessToast("Uploads deleted");
      }
    } catch (err) {
      reportApiError(err, "Failed to delete the selected uploads.");
    } finally {
      setDeleting(false);
    }
  };

  if (loading && !detail) {
    return <LoadingIndicator label="Loading event…" className="py-16" />;
  }

  if (!detail) {
    return <p className="text-sm text-muted-foreground">Event not found.</p>;
  }

  const { event, usage } = detail;
  const pageCount = Math.max(1, Math.ceil(usage.mediaCount / PAGE_SIZE));
  const albumUrl = `${baseWebUrl}/e/${event.slug}`;
  const showUrl = `${baseWebUrl}/events/${event.slug}/slideshow`;
  const qrImageUrl = `${API_URL}/qr/${event.slug}?origin=${encodeURIComponent(baseWebUrl)}`;

  return (
    <div className="space-y-4">
      <Link
        href={`/admin/organizers/${event.organizerId}`}
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
      >
        Back to organizer
      </Link>

      <section className="rounded-xl border bg-background p-4 sm:p-5">
        <h1 className="text-lg font-semibold">{event.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {event.slug} · {event.category} · Created {formatWhen(event.createdAt)}
        </p>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <Info label="Organizer" value={organizerLabel(event.organizerName, event.organizerEmail)} />
          <Info label="Uploads" value={`${usage.mediaCount} / ${event.maxMediaCount}`} />
          <Info label="Guests uploading" value={String(usage.contributorCount)} />
          <Info label="Storage" value={formatStorageSize(usage.bytes)} />
          <Info label="Photos" value={String(usage.photoCount)} />
          <Info label="Videos" value={String(usage.videoCount)} />
          <Info label="Payment" value={event.paymentStatus[0].toUpperCase() + event.paymentStatus.slice(1)} />
          <Info label="Uploads open" value={event.uploadsEnabled ? "Yes" : "No"} />
        </dl>

        <form onSubmit={savePlan} className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-end">
          <label className="grid gap-1 text-xs text-muted-foreground">
            Plan
            <select
              value={plan}
              onChange={(item) => setPlan(item.target.value as typeof plan)}
              className="h-9 rounded-md border bg-background px-2 text-sm text-foreground capitalize"
            >
              <option value="free">Free</option>
              <option value="premium">Premium</option>
              <option value="pro">Pro</option>
            </select>
          </label>
          <Button type="submit" disabled={saving || plan === event.plan}>
            {saving ? "Saving…" : "Change plan"}
          </Button>
        </form>
      </section>

      <section className="rounded-xl border bg-background p-4 sm:p-5">
        <h2 className="text-sm font-semibold">Invitation and QR</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Share the guest album, or open the live photo wall on a screen.
        </p>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <p className="text-xs font-medium text-muted-foreground">Guest album</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                readOnly
                value={albumUrl.replace(/^https?:\/\//, "")}
                className="min-w-0 flex-1 rounded-md border bg-background px-3 py-2 text-sm"
              />
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="icon" onClick={() => copyLink(albumUrl, "album")} aria-label="Copy album link">
                  <Copy className="h-4 w-4" />
                </Button>
                <a
                  href={albumUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(buttonVariants({ size: "sm" }), "rounded-md")}
                >
                  Open
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
            {copied === "album" ? <p className="text-xs text-primary">Album link copied.</p> : null}
            <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
              <div className="rounded-lg border bg-white p-2">
                <img src={qrImageUrl} alt={`${event.name} QR code`} className="h-36 w-36 object-contain" />
              </div>
              <div className="flex flex-col gap-2">
                <Button type="button" variant="outline" size="sm" onClick={downloadQr} disabled={downloadingQr}>
                  <Download className="h-4 w-4" />
                  {downloadingQr ? "Downloading…" : "Download QR"}
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setQrDialogOpen(true)}>
                  <LayoutTemplate className="h-4 w-4" />
                  Invitation template
                </Button>
              </div>
            </div>
          </div>
          <div className="space-y-3">
            <p className="text-xs font-medium text-muted-foreground">QR show</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                readOnly
                value={showUrl.replace(/^https?:\/\//, "")}
                className="min-w-0 flex-1 rounded-md border bg-background px-3 py-2 text-sm"
              />
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="icon" onClick={() => copyLink(showUrl, "show")} aria-label="Copy QR show link">
                  <Copy className="h-4 w-4" />
                </Button>
                <a
                  href={showUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(buttonVariants({ size: "sm" }), "rounded-md")}
                >
                  Open
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
            {copied === "show" ? <p className="text-xs text-primary">QR show link copied.</p> : null}
            <p className="text-xs text-muted-foreground">
              Open this on a TV or projector. Guests scan the same QR to add photos during the show.
            </p>
          </div>
        </div>
      </section>

      <QrDownloadDialog
        open={qrDialogOpen}
        onOpenChange={setQrDialogOpen}
        eventName={event.name}
        eventDate={event.eventDate}
        qrImageUrl={qrImageUrl}
        onDownload={downloadInvitation}
      />

      <section className="rounded-xl border bg-background p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-semibold">Uploads</h2>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => void downloadEventZip()} disabled={usage.mediaCount === 0}>
              <Download className="h-4 w-4" />
              Download event ZIP
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={downloadSelected} disabled={selectedItems.length === 0}>
              <Download className="h-4 w-4" />
              Download selected{selectedItems.length > 0 ? ` (${selectedItems.length})` : ""}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => void deleteSelected()} disabled={selectedItems.length === 0 || deleting}>
              <Trash2 className="h-4 w-4" />
              {deleting ? "Deleting…" : "Delete selected"}
            </Button>
          </div>
        </div>
        {detail.media.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No photos or videos yet.</p>
        ) : (
          <>
          <label className="mt-4 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={allPageSelected} onChange={togglePage} />
            Select this page
          </label>
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {detail.media.map((item) => (
              <li key={item.id} className="relative overflow-hidden rounded-lg border">
                <label className="absolute top-2 left-2 z-10 flex size-7 items-center justify-center rounded-md bg-background/90 shadow-sm">
                  <input
                    type="checkbox"
                    checked={Boolean(selected[item.id])}
                    aria-label={`Select upload from ${item.guestName || "guest"}`}
                    onChange={() => toggleItem(item)}
                  />
                </label>
                {item.url && item.type === "photo" ? (
                  <button
                    type="button"
                    className="block w-full cursor-zoom-in"
                    aria-label={`View photo from ${item.guestName || "guest"}`}
                    onClick={() => setPreview(item)}
                  >
                    <LazyGalleryPhoto
                      thumbnailUrl={item.thumbnailUrl}
                      previewUrl={item.previewUrl}
                      fullUrl={item.url ?? ""}
                      alt={item.caption || item.guestName || "Upload"}
                      className="aspect-square w-full object-cover"
                    />
                  </button>
                ) : item.url ? (
                  <button
                    type="button"
                    className="block w-full cursor-zoom-in"
                    aria-label={`View video from ${item.guestName || "guest"}`}
                    onClick={() => setPreview(item)}
                  >
                    <LazyVideo src={item.url} className="pointer-events-none aspect-square w-full object-cover" />
                  </button>
                ) : (
                  <div className="flex aspect-square items-center justify-center text-xs text-muted-foreground">
                    No preview
                  </div>
                )}
                <div className="space-y-0.5 px-2 py-2 text-xs">
                  <p className="truncate font-medium">{item.guestName || "Guest"}</p>
                  <p className="text-muted-foreground">
                    {item.type} · {formatStorageSize(item.fileSize)} · {item.status}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          </>
        )}
        {usage.mediaCount > PAGE_SIZE ? (
          <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
            <span>
              Page {page + 1} of {pageCount}
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page + 1 >= pageCount}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        ) : null}
      </section>

      <Dialog open={Boolean(preview)} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent className="max-h-[92vh] w-[min(96vw,960px)] max-w-[min(96vw,960px)] gap-3 overflow-y-auto sm:max-w-[min(96vw,960px)]">
          <DialogHeader>
            <DialogTitle>{preview?.guestName || "Upload"}</DialogTitle>
          </DialogHeader>
          {preview?.url ? (
            <div className="flex max-h-[72vh] items-center justify-center overflow-hidden rounded-lg bg-black">
              {preview.type === "photo" ? (
                <GalleryViewPhoto
                  previewUrl={preview.previewUrl}
                  fullUrl={preview.url}
                  alt={preview.caption || preview.guestName || "Upload"}
                  className="max-h-[72vh] max-w-full object-contain"
                />
              ) : (
                <video src={preview.url} controls className="max-h-[72vh] max-w-full" />
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No preview available.</p>
          )}
          {preview ? (
            <p className="text-sm text-muted-foreground">
              {preview.type} · {formatStorageSize(preview.fileSize)} · {preview.status}
              {preview.caption ? ` · ${preview.caption}` : ""}
            </p>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border px-3 py-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium">{value}</dd>
    </div>
  );
}
