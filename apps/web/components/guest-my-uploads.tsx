"use client";

import { useEffect, useState } from "react";
import { ImagesIcon } from "@phosphor-icons/react";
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

type GuestMediaItem = {
  id: string;
  type: "photo" | "video";
  mimeType: string;
  caption: string | null;
  url: string;
  thumbnailUrl?: string;
  previewUrl?: string;
  status: "pending" | "approved" | "rejected";
};

type GuestMyUploadsDialogProps = {
  slug: string;
  guestId: string;
  refreshKey?: number;
  light?: boolean;
};

const statusLabel = {
  pending: "Pending review",
  approved: "In gallery",
  rejected: "Rejected",
} as const;

const statusClass = {
  pending: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  approved: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200",
  rejected: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
} as const;

export function GuestMyUploadsDialog({
  slug,
  guestId,
  refreshKey = 0,
  light = false,
}: GuestMyUploadsDialogProps) {
  const t = guestTheme(light);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<GuestMediaItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;

    const load = async () => {
      setLoading(true);
      try {
        const res = await apiFetch(
          `/e/${slug}/my-media?guestId=${encodeURIComponent(guestId)}`
        );
        setItems((res as { items: GuestMediaItem[] }).items);
      } catch (err) {
        console.error(err);
        reportApiError(err, "Failed to load your uploads.");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [slug, guestId, refreshKey, open]);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        aria-label="My uploads"
        title="My uploads"
        className={cn("size-12 shrink-0 rounded-2xl border p-0 sm:size-14", t.tileBtn)}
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
            <DialogTitle className="pr-8 text-lg font-bold tracking-tight">
              My uploads
            </DialogTitle>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">
            {loading ? (
              <p className={cn("py-6 text-center text-sm", t.muted)}>Loading your uploads…</p>
            ) : items.length === 0 ? (
              <p className={cn("py-6 text-center text-sm", t.muted)}>
                You haven&apos;t uploaded anything yet.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {items.map((item) => {
                  const isPhoto =
                    item.type === "photo" || item.mimeType.startsWith("image/");

                  return (
                    <div
                      key={item.id}
                      className={cn("overflow-hidden rounded-2xl border", t.soft)}
                    >
                      {isPhoto ? (
                        <LazyGalleryPhoto
                          thumbnailUrl={item.thumbnailUrl}
                          previewUrl={item.previewUrl}
                          fullUrl={item.url}
                          alt={item.caption ?? "Your upload"}
                          className="aspect-square w-full object-cover"
                        />
                      ) : (
                        <LazyVideo
                          src={item.url}
                          className="aspect-square w-full object-cover"
                        />
                      )}
                      <div className="space-y-1 p-2.5">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium",
                            statusClass[item.status]
                          )}
                        >
                          {statusLabel[item.status]}
                        </span>
                        {item.caption && (
                          <p className={cn("truncate text-xs", t.muted)}>{item.caption}</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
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