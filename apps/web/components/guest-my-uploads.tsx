"use client";

import { useEffect, useState } from "react";
import {
  CameraIcon,
  DotsThreeIcon,
  HeartIcon,
  ImagesIcon,
  ShareNetworkIcon,
  TrashIcon,
  UploadSimpleIcon,
} from "@phosphor-icons/react";
import { apiFetch, reportApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { guestTheme } from "@/lib/guest-theme";
import { LazyGalleryPhoto, LazyVideo } from "@/components/lazy-media";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type GuestMediaItem = {
  id: string;
  type: "photo" | "video";
  mimeType: string;
  guestName: string | null;
  caption: string | null;
  createdAt?: string;
  url: string;
  thumbnailUrl?: string;
  previewUrl?: string;
  status: "pending" | "approved" | "rejected";
  likesCount: number | null;
};

const statusLabel = {
  pending: "Pending review",
  approved: "In album",
  rejected: "Not approved",
} as const;

const statusClass = {
  pending: "bg-amber-400 text-amber-950",
  approved: "bg-black/55 text-white",
  rejected: "bg-red-500 text-white",
} as const;

type GuestMyPhotosProps = {
  slug: string;
  guestId: string;
  guestName?: string;
  refreshKey?: number;
  light?: boolean;
  /** Shares an item that is in the album. */
  onShare?: (item: GuestMediaItem) => void;
  /** Called after the guest deleted one of their uploads. */
  onDeleted?: () => void;
  onOpenCamera?: () => void;
  onOpenUpload?: () => void;
  uploadsEnabled?: boolean;
  /** Profile header with name and stats (the phone tab shows it). */
  showProfile?: boolean;
};

/** The guest's own uploads: stats, a grid with status, share and delete. */
export function GuestMyPhotos({
  slug,
  guestId,
  guestName,
  refreshKey = 0,
  light = false,
  onShare,
  onDeleted,
  onOpenCamera,
  onOpenUpload,
  uploadsEnabled = true,
  showProfile = false,
}: GuestMyPhotosProps) {
  const t = guestTheme(light);
  const [items, setItems] = useState<GuestMediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const res = await apiFetch<{ items: GuestMediaItem[] }>(
          `/e/${slug}/my-media?guestId=${encodeURIComponent(guestId)}`
        );
        if (!cancelled) setItems(res.items);
      } catch (err) {
        console.error(err);
        reportApiError(err, "Failed to load your uploads.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    queueMicrotask(() => void load());
    return () => {
      cancelled = true;
    };
  }, [slug, guestId, refreshKey]);

  const remove = async (item: GuestMediaItem) => {
    if (!window.confirm("Delete this from the album? This can't be undone.")) return;
    setDeletingId(item.id);
    try {
      await apiFetch(`/e/${slug}/my-media/${item.id}`, { method: "DELETE" });
      setItems((prev) => prev.filter((other) => other.id !== item.id));
      onDeleted?.();
    } catch (err) {
      reportApiError(err, "Couldn't delete it. Try again.");
    } finally {
      setDeletingId(null);
    }
  };

  const inAlbum = items.filter((item) => item.status === "approved").length;
  const likes = items.reduce((sum, item) => sum + (item.likesCount ?? 0), 0);
  const showLikes = items.some((item) => item.likesCount !== null);
  const initial = (guestName || "G").trim().charAt(0).toUpperCase();

  return (
    <div className="space-y-5">
      {showProfile && (
        <div className={cn("rounded-3xl border p-5", t.surface)}>
          <div className="flex items-center gap-3">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary font-heading text-2xl font-bold text-primary-foreground">
              {initial}
            </span>
            <div className="min-w-0">
              <p className="truncate font-heading text-xl font-bold">{guestName || "Guest"}</p>
              <p className={cn("text-xs", t.muted)}>Your photos at this event</p>
            </div>
          </div>
          <div className={cn("mt-4 grid divide-x rounded-2xl border text-center", t.line, showLikes ? "grid-cols-3" : "grid-cols-2")}>
            {[
              { label: "Shared", value: items.length },
              { label: "In album", value: inAlbum },
              ...(showLikes ? [{ label: "Likes", value: likes }] : []),
            ].map((stat) => (
              <div key={stat.label} className={cn("py-2.5", t.line)}>
                <p className="font-heading text-lg font-bold">{loading ? "–" : stat.value}</p>
                <p className={cn("text-[11px]", t.muted)}>{stat.label}</p>
              </div>
            ))}
          </div>
          {uploadsEnabled && (onOpenCamera || onOpenUpload) && (
            <div className="mt-3 flex gap-2">
              {onOpenCamera && (
                <Button type="button" className={cn("h-11 flex-1 rounded-2xl text-sm font-bold", t.cta)} onClick={onOpenCamera}>
                  <CameraIcon weight="bold" className="size-4" />
                  Take photo
                </Button>
              )}
              {onOpenUpload && (
                <Button
                  type="button"
                  variant="outline"
                  className={cn("h-11 flex-1 rounded-2xl border text-sm font-bold", t.tileBtn)}
                  onClick={onOpenUpload}
                >
                  <UploadSimpleIcon weight="bold" className="size-4" />
                  Upload
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {loading ? (
        <p className={cn("py-6 text-center text-sm", t.muted)}>Loading your photos…</p>
      ) : items.length === 0 ? (
        <div className={cn("flex flex-col items-center gap-2 rounded-3xl border border-dashed px-6 py-10 text-center", t.line)}>
          <ImagesIcon weight="duotone" className={cn("size-10", t.muted)} />
          <p className="text-sm font-semibold">No photos yet</p>
          <p className={cn("text-xs", t.muted)}>Photos you take or upload show up here.</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
          {items.map((item) => {
            const isPhoto = item.type === "photo" || item.mimeType.startsWith("image/");
            return (
              <div
                key={item.id}
                className={cn(
                  "relative aspect-square overflow-hidden rounded-xl",
                  t.soft,
                  deletingId === item.id && "opacity-40"
                )}
              >
                {isPhoto ? (
                  <LazyGalleryPhoto
                    thumbnailUrl={item.thumbnailUrl}
                    previewUrl={item.previewUrl}
                    fullUrl={item.url}
                    alt={item.caption ?? "Your upload"}
                    className="size-full object-cover"
                  />
                ) : (
                  <LazyVideo src={item.url} className="size-full object-cover" />
                )}
                <span
                  className={cn(
                    "absolute bottom-1.5 left-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold backdrop-blur",
                    statusClass[item.status]
                  )}
                >
                  {item.status === "approved" && item.likesCount ? (
                    <span className="inline-flex items-center gap-1">
                      <HeartIcon weight="fill" className="size-3" />
                      {item.likesCount}
                    </span>
                  ) : (
                    statusLabel[item.status]
                  )}
                </span>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    aria-label="Photo options"
                    disabled={deletingId === item.id}
                    className="absolute right-1.5 top-1.5 flex size-8 items-center justify-center rounded-full bg-black/50 text-white outline-none backdrop-blur"
                  >
                    <DotsThreeIcon weight="bold" className="size-5" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="min-w-40 rounded-xl p-1">
                    {onShare && item.status === "approved" && (
                      <DropdownMenuItem onClick={() => onShare(item)}>
                        <ShareNetworkIcon className="size-4" />
                        Share
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem variant="destructive" onClick={() => void remove(item)}>
                      <TrashIcon className="size-4" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

type GuestMyUploadsDialogProps = Omit<GuestMyPhotosProps, "showProfile"> & {
  /** Extra classes for the trigger button. */
  triggerClassName?: string;
};

/** Button + popup with the guest's own uploads (used on computers). */
export function GuestMyUploadsDialog({ triggerClassName, onShare, ...props }: GuestMyUploadsDialogProps) {
  const t = guestTheme(props.light ?? false);
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        aria-label="My photos"
        title="My photos"
        className={cn("size-12 shrink-0 rounded-2xl border p-0 sm:size-14", t.tileBtn, triggerClassName)}
        onClick={() => setOpen(true)}
      >
        <ImagesIcon weight="bold" className="size-5 sm:size-6" />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className={cn(
            "flex max-h-[88vh] w-[calc(100vw-2rem)] max-w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-lg",
            t.dialog
          )}
        >
          <DialogHeader className="px-5 pb-3 pt-5 text-left">
            <DialogTitle className="pr-8 text-lg font-bold tracking-tight">My photos</DialogTitle>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">
            {open && (
              <GuestMyPhotos
                {...props}
                onShare={
                  onShare
                    ? (item) => {
                        setOpen(false);
                        onShare(item);
                      }
                    : undefined
                }
              />
            )}
          </div>

          <DialogFooter className={cn("flex-row justify-end border-t px-5 py-4", t.line)}>
            <Button
              type="button"
              className={cn("h-12 rounded-full px-8 text-sm font-bold", t.cta)}
              onClick={() => setOpen(false)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
