"use client";

import { X } from "lucide-react";
import { dismissDeleteBatch, hideDeletePopup, useDeleteQueue } from "@/lib/delete-queue";

function progressWidth(deleted: number, total: number) {
  if (total <= 0) return 0;
  return Math.round((deleted / total) * 100);
}

export function DeleteQueuePanel() {
  const batches = useDeleteQueue();
  if (batches.length === 0) return null;

  const popup = [...batches].reverse().find((batch) => batch.popupOpen) ?? null;
  const background = batches.filter((batch) => !batch.popupOpen);

  return (
    <>
      {popup && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-labelledby="delete-all-progress"
            className="w-full max-w-sm rounded-2xl border bg-card p-5 text-card-foreground shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p id="delete-all-progress" className="text-sm font-medium">
                  {popup.deleted} / {popup.total} deleted
                </p>
                <p className="mt-1 truncate text-xs text-muted-foreground">{popup.label}</p>
              </div>
              <button
                type="button"
                className="rounded-md p-1 text-muted-foreground hover:bg-muted"
                aria-label="Close delete progress"
                onClick={() => hideDeletePopup(popup.id)}
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary transition-[width]"
                style={{ width: `${progressWidth(popup.deleted, popup.total)}%` }}
              />
            </div>
            {popup.status === "done" && (
              <p className="mt-3 text-xs text-muted-foreground">All photos and videos were deleted.</p>
            )}
            {popup.status === "error" && (
              <p className="mt-3 text-xs text-muted-foreground">
                {popup.failed} still in the library. Storage delete did not finish for those items.
              </p>
            )}
          </div>
        </div>
      )}
      {background.length > 0 && (
        <div className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-3 z-50 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border bg-card text-card-foreground shadow-2xl md:bottom-6 md:right-6">
          {background.map((batch) => {
            const finished = batch.status === "done" || batch.status === "error";
            return (
              <section key={batch.id} className="border-t first:border-t-0">
                <div className="flex items-center gap-2 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {batch.deleted} / {batch.total} deleted
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {batch.status === "error"
                        ? `${batch.failed} still in the library`
                        : batch.label}
                    </p>
                  </div>
                  {finished && (
                    <button
                      type="button"
                      className="rounded-md p-1 text-muted-foreground hover:bg-muted"
                      aria-label="Dismiss delete progress"
                      onClick={() => dismissDeleteBatch(batch.id)}
                    >
                      <X className="size-4" />
                    </button>
                  )}
                </div>
                <div className="mx-3 mb-2 h-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-primary transition-[width]"
                    style={{ width: `${progressWidth(batch.deleted, batch.total)}%` }}
                  />
                </div>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
