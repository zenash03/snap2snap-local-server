"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Download,
  EyeOff,
  Trash2,
  Upload,
} from "lucide-react";
import {
  apiFetch,
  apiFetchBlobWithProgress,
  reportApiError,
  showErrorAlert,
  showSuccessToast,
} from "@/lib/api";
import { useBaseWebUrl } from "@/lib/use-base-web-url";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { LazyGalleryPhoto, GalleryViewPhoto, LazyVideo } from "@/components/lazy-media";
import {
  ORGANIZER_PLANS_UI_ENABLED,
  eventHasPaidPlan,
  type EventPlan,
  type PaymentStatus,
} from "@/lib/plans";
import { enqueueDownloads } from "@/lib/download-queue";
import { enqueueDeletes, purgeEventMediaStorage } from "@/lib/delete-queue";
import { useEventRoute } from "@/components/organizer/event-route-context";
import { EventMediaSkeleton } from "@/components/organizer/organizer-loading-skeletons";
import { Skeleton } from "@/components/ui/skeleton";

type EventRecord = {
  id: string;
  name: string;
  slug: string;
  plan: EventPlan;
  paymentStatus: PaymentStatus;
  maxMediaCount: number;
  mediaCount?: number;
  slideshowStyle?: "classic" | "deck" | "rain" | "mosaic";
  features?: { zipDownload: boolean; photoWall?: boolean; deleteAll?: boolean };
};

type Media = {
  id: string;
  type: "photo" | "video";
  mimeType: string;
  fileSize: number;
  guestName: string | null;
  caption: string | null;
  createdAt: string;
  url: string;
  thumbnailUrl?: string;
  previewUrl?: string;
  status?: "pending" | "approved" | "rejected";
};

type MediaTab = "published" | "pending" | "hidden";

function mediaFilename(item: Media) {
  const ext = (item.mimeType ?? "application/octet-stream").split("/")[1] || "bin";
  const baseName =
    item.guestName?.replace(/\s+/g, "_") ||
    item.caption?.slice(0, 20).replace(/\s+/g, "_") ||
    item.id;
  return `${baseName}.${ext}`;
}

export default function EventMediaPage() {
  const baseWebUrl = useBaseWebUrl();
  const { slug, event: routeEvent, eventReady } = useEventRoute();
  const event = routeEvent as EventRecord | null;

  const [media, setMedia] = useState<Media[]>([]);
  const [mediaLoading, setMediaLoading] = useState(true);
  const [tab, setTab] = useState<MediaTab>("published");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");

  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [deleteAllBusy, setDeleteAllBusy] = useState(false);

  // Show the loading state again whenever a different event's media loads.
  const mediaKey = eventReady && slug ? slug : null;
  const [loadingKey, setLoadingKey] = useState(mediaKey);
  if (loadingKey !== mediaKey) {
    setLoadingKey(mediaKey);
    if (mediaKey) setMediaLoading(true);
  }

  useEffect(() => {
    if (!eventReady || !slug) return;

    let cancelled = false;

    const load = async () => {
      try {
        const list = await apiFetch<Media[]>(`/events/${slug}/media`);
        if (!cancelled) setMedia(list);
      } catch (err) {
        if (!cancelled) reportApiError(err, "Failed to load media");
      } finally {
        if (!cancelled) setMediaLoading(false);
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [slug, eventReady]);

  const filteredMedia = useMemo(() => {
    let items = media;
    if (tab === "published") {
      items = media.filter((m) => m.status === "approved" || !m.status);
    } else if (tab === "pending") {
      items = media.filter((m) => m.status === "pending");
    } else {
      items = media.filter((m) => m.status === "rejected");
    }

    return [...items].sort((a, b) => {
      const aTime = new Date(a.createdAt).getTime();
      const bTime = new Date(b.createdAt).getTime();
      return sortOrder === "newest" ? bTime - aTime : aTime - bTime;
    });
  }, [media, tab, sortOrder]);

  const tabCounts = useMemo(
    () => ({
      published: media.filter((m) => m.status === "approved" || !m.status).length,
      pending: media.filter((m) => m.status === "pending").length,
      hidden: media.filter((m) => m.status === "rejected").length,
    }),
    [media]
  );

  const uploadCount = event?.mediaCount ?? media.length;
  const uploadLimit = event?.maxMediaCount ?? 100;
  const uploadPercent = Math.min(100, Math.round((uploadCount / uploadLimit) * 100));

  const queueFile = (slug: string, item: Media) => ({
    name: mediaFilename(item),
    load: (onProgress: (percent: number) => void) =>
      apiFetchBlobWithProgress(`/events/${slug}/media/${item.id}/download`, {}, onProgress),
  });

  const handleDownloadSingle = (item: Media) => {
    if (!event) return;
    enqueueDownloads({
      label: mediaFilename(item),
      files: [queueFile(event.slug, item)],
    });
  };

  const handleDownloadAll = async () => {
    if (!event) return;
    if (!(event.features?.zipDownload ?? eventHasPaidPlan(event.plan, event.paymentStatus))) {
      showErrorAlert("ZIP download is not included on this plan");
      return;
    }
    try {
      const latest = await apiFetch<Media[]>(`/events/${event.slug}/media`);
      setMedia(latest);
      const approved = latest.filter((item) => item.status === "approved" || !item.status);
      if (approved.length === 0) {
        showErrorAlert("There are no approved photos or videos to download yet.");
        return;
      }
      const slug = event.slug;
      enqueueDownloads({
        label: `${event.name} · ${approved.length} approved`,
        zipName: approved.length > 1 ? `${slug}_approved.zip` : undefined,
        files: approved.map((item) => queueFile(slug, item)),
      });
    } catch (err) {
      reportApiError(err, "Failed to download media");
    }
  };

  const startDeleteAll = async () => {
    if (!event) return;
    setDeleteAllBusy(true);
    try {
      const latest = await apiFetch<Media[]>(`/events/${event.slug}/media`);
      setMedia(latest);
      if (latest.length === 0) {
        const { deleted } = await purgeEventMediaStorage(event.slug);
        showSuccessToast(
          deleted > 0
            ? `Removed ${deleted} leftover file${deleted === 1 ? "" : "s"} from storage.`
            : "No leftover files were found in storage."
        );
        setConfirmDeleteAll(false);
        return;
      }
      const slug = event.slug;
      enqueueDeletes({
        label: event.name,
        slug,
        ids: latest.map((item) => item.id),
        onDeleted: (ids) => {
          const gone = new Set(ids);
          setMedia((prev) => prev.filter((item) => !gone.has(item.id)));
        },
      });
      setConfirmDeleteAll(false);
    } catch (err) {
      reportApiError(err, "Failed to delete media");
    } finally {
      setDeleteAllBusy(false);
    }
  };

  const handleDelete = async (item: Media) => {
    if (!event || !confirm("Delete this item?")) return;
    try {
      await apiFetch(`/events/${event.slug}/media/${item.id}`, { method: "DELETE" });
      setMedia((prev) => prev.filter((m) => m.id !== item.id));
    } catch (err) {
      reportApiError(err, "Failed to delete media");
    }
  };

  const handleApprove = async (item: Media) => {
    if (!event) return;
    try {
      await apiFetch(`/events/${event.slug}/media/${item.id}/approve`, {
        method: "POST",
      });
      setMedia((prev) =>
        prev.map((m) => (m.id === item.id ? { ...m, status: "approved" as const } : m))
      );
    } catch (err) {
      reportApiError(err, "Failed to approve media");
    }
  };

  const handleReject = async (item: Media) => {
    if (!event) return;
    try {
      await apiFetch(`/events/${event.slug}/media/${item.id}/reject`, {
        method: "POST",
      });
      setMedia((prev) =>
        prev.map((m) => (m.id === item.id ? { ...m, status: "rejected" as const } : m))
      );
    } catch (err) {
      reportApiError(err, "Failed to reject media");
    }
  };

  if (!eventReady) {
    return <EventMediaSkeleton />;
  }
  if (!event) {
    return <div className="text-sm text-red-500">Event not found</div>;
  }

  const guestUploadUrl = `${baseWebUrl}/e/${event.slug}`;
  const canZipDownload =
    event.features?.zipDownload ?? eventHasPaidPlan(event.plan, event.paymentStatus);
  const canPhotoWall =
    event.features?.photoWall ?? eventHasPaidPlan(event.plan, event.paymentStatus);
  const canDeleteAll =
    event.features?.deleteAll ?? eventHasPaidPlan(event.plan, event.paymentStatus);

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden rounded-2xl border-border/70 bg-muted/30">
        <CardContent className="flex flex-col gap-6 p-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl space-y-2">
            <h2 className="font-heading text-2xl font-semibold tracking-tight">
              Your Photos & Videos
            </h2>
            <p className="text-sm text-muted-foreground">
              Upload photos and videos to your Photo Wall and Digital Album. Share
              the event link so guests can contribute too.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href={guestUploadUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-sm font-medium text-primary-foreground"
              >
                <Upload className="h-4 w-4" />
                Upload Photos
              </a>
              {canZipDownload ? (
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl"
                onClick={handleDownloadAll}
              >
                <Download className="mr-1.5 h-4 w-4" />
                Download All
              </Button>
              ) : ORGANIZER_PLANS_UI_ENABLED ? (
                <Link
                  href={`/events/${event.slug}/settings?tab=plan`}
                  className="inline-flex h-8 items-center justify-center rounded-xl border px-3 text-sm font-medium hover:bg-muted"
                >
                  ZIP download is not on this plan
                </Link>
              ) : (
                <span className="inline-flex h-8 items-center rounded-xl border px-3 text-sm text-muted-foreground">
                  ZIP download is not on this plan
                </span>
              )}
              {canDeleteAll ? (
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl"
                onClick={() => setConfirmDeleteAll(true)}
              >
                <Trash2 className="mr-1.5 h-4 w-4" />
                Delete All
              </Button>
              ) : ORGANIZER_PLANS_UI_ENABLED ? (
                <Link
                  href={`/events/${event.slug}/settings?tab=plan`}
                  className="inline-flex h-8 items-center justify-center rounded-xl border px-3 text-sm font-medium hover:bg-muted"
                >
                  Delete all is not on this plan
                </Link>
              ) : (
                <span className="inline-flex h-8 items-center rounded-xl border px-3 text-sm text-muted-foreground">
                  Delete all is not on this plan
                </span>
              )}
              {canPhotoWall ? (
              <Link
                href={`/events/${event.slug}/slideshow`}
                className="inline-flex h-8 items-center justify-center rounded-xl border px-3 text-sm font-medium hover:bg-muted"
              >
                Open photo wall
              </Link>
              ) : ORGANIZER_PLANS_UI_ENABLED ? (
                <Link
                  href={`/events/${event.slug}/settings?tab=plan`}
                  className="inline-flex h-8 items-center justify-center rounded-xl border px-3 text-sm font-medium hover:bg-muted"
                >
                  Photo wall is not on this plan
                </Link>
              ) : (
                <span className="inline-flex h-8 items-center rounded-xl border px-3 text-sm text-muted-foreground">
                  Photo wall is not on this plan
                </span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl border-border/70">
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="text-sm font-medium">
              Upload Limit ({event.plan} plan)
            </p>
            <p className="text-xs text-muted-foreground">
              {uploadCount} of {uploadLimit} uploads used
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative h-14 w-14">
              <svg viewBox="0 0 36 36" className="h-14 w-14 -rotate-90">
                <circle
                  cx="18"
                  cy="18"
                  r="15.5"
                  fill="none"
                  className="stroke-muted"
                  strokeWidth="3"
                />
                <circle
                  cx="18"
                  cy="18"
                  r="15.5"
                  fill="none"
                  className="stroke-primary"
                  strokeWidth="3"
                  strokeDasharray={`${uploadPercent} 100`}
                  strokeLinecap="round"
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold">
                {uploadPercent}%
              </span>
            </div>
            {ORGANIZER_PLANS_UI_ENABLED ? (
              <Link
                href={`/events/${event.slug}/settings?tab=plan`}
                className="text-sm font-medium text-primary hover:underline"
              >
                Get More
              </Link>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "published" as const, label: "Published", icon: CheckCircle2, count: tabCounts.published },
              { id: "pending" as const, label: "Need Approval", icon: Clock, count: tabCounts.pending },
              { id: "hidden" as const, label: "Hidden", icon: EyeOff, count: tabCounts.hidden },
            ] as const
          ).map(({ id, label, icon: Icon, count }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                tab === id
                  ? "border-primary bg-primary/10 text-primary dark:bg-accent"
                  : "border-border text-muted-foreground hover:bg-muted/50 hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4" />
              {label} ({count})
            </button>
          ))}
        </div>

        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          Sort by:
          <select
            className="rounded-lg border border-border bg-background px-2 py-1 text-sm text-foreground"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as "newest" | "oldest")}
          >
            <option value="newest">Date added (newest)</option>
            <option value="oldest">Date added (oldest)</option>
          </select>
        </label>
      </div>

      {mediaLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 10 }).map((_, index) => (
            <Skeleton key={index} className="aspect-square w-full rounded-xl" />
          ))}
        </div>
      ) : filteredMedia.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/70 py-16 text-center text-sm text-muted-foreground">
          No {tab === "published" ? "published" : tab === "pending" ? "pending" : "hidden"}{" "}
          media yet.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {filteredMedia.map((item, index) => {
            const isPhoto =
              item.type === "photo" || (item.mimeType ?? "").startsWith("image/");

            return (
              <div
                key={item.id}
                className="group overflow-hidden rounded-xl border border-border/70 bg-card shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => {
                    setLightboxIndex(index);
                    setLightboxOpen(true);
                  }}
                  className="block w-full overflow-hidden"
                >
                  {isPhoto ? (
                    <LazyGalleryPhoto
                      thumbnailUrl={item.thumbnailUrl}
                      previewUrl={item.previewUrl}
                      fullUrl={item.url}
                      alt={item.guestName ?? "Media"}
                      className="aspect-square w-full object-cover transition-transform group-hover:scale-105"
                    />
                  ) : (
                    <LazyVideo
                      src={item.url}
                      className="aspect-square w-full object-cover"
                    />
                  )}
                </button>
                <div className="space-y-2 border-t p-2">
                  {item.guestName && (
                    <p className="truncate text-xs text-muted-foreground">{item.guestName}</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="text-[11px] text-primary hover:underline"
                      onClick={() => handleDownloadSingle(item)}
                    >
                      Download
                    </button>
                    <button
                      type="button"
                      className="text-[11px] text-red-500 hover:underline"
                      onClick={() => handleDelete(item)}
                    >
                      Delete
                    </button>
                    {tab === "pending" && (
                      <>
                        <button
                          type="button"
                          className="text-[11px] text-green-600 hover:underline"
                          onClick={() => handleApprove(item)}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className="text-[11px] text-amber-600 hover:underline"
                          onClick={() => handleReject(item)}
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={confirmDeleteAll} onOpenChange={setConfirmDeleteAll}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Delete all photos and videos?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This removes every file from storage and from this event. It cannot be undone.
          </p>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmDeleteAll(false)}
              disabled={deleteAllBusy}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void startDeleteAll()}
              disabled={deleteAllBusy}
            >
              {deleteAllBusy ? "Starting…" : "Delete all"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <DialogContent className="flex max-h-[90vh] w-[min(96vw,900px)] max-w-[min(96vw,900px)] flex-col overflow-hidden rounded-2xl p-0 sm:max-w-[min(96vw,900px)]">
          <DialogHeader className="border-b px-4 py-3">
            <DialogTitle>
              {filteredMedia[lightboxIndex]?.guestName ?? "Media preview"}
            </DialogTitle>
          </DialogHeader>
          <div className="flex min-h-[50vh] flex-1 items-center justify-center bg-muted/30 p-4">
            {filteredMedia[lightboxIndex] &&
              (filteredMedia[lightboxIndex].type === "photo" ||
              (filteredMedia[lightboxIndex].mimeType ?? "").startsWith("image/") ? (
                <GalleryViewPhoto
                  previewUrl={filteredMedia[lightboxIndex].previewUrl}
                  fullUrl={filteredMedia[lightboxIndex].url}
                  alt=""
                  className="max-h-[65vh] max-w-full rounded-lg object-contain"
                />
              ) : (
                <video
                  src={filteredMedia[lightboxIndex].url}
                  controls
                  className="max-h-[65vh] max-w-full rounded-lg"
                />
              ))}
          </div>
          <DialogFooter className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={lightboxIndex <= 0}
              onClick={() => setLightboxIndex((index) => index - 1)}
            >
              Previous
            </Button>
            <span className="text-xs text-muted-foreground">
              {filteredMedia.length > 0
                ? `${lightboxIndex + 1} / ${filteredMedia.length}`
                : "0 / 0"}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={lightboxIndex >= filteredMedia.length - 1}
              onClick={() => setLightboxIndex((index) => index + 1)}
            >
              Next
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}
