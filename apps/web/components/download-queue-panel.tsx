"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { dismissDownloadBatch, useDownloadQueue, type DownloadBatch } from "@/lib/download-queue";

function batchProgress(batch: DownloadBatch) {
  if (batch.status === "zipping") return batch.zipProgress;
  if (batch.tasks.length === 0) return 0;
  const completed = batch.tasks.filter((task) => task.status === "done" || task.status === "error").length;
  const active = batch.tasks.find((task) => task.status === "active");
  return Math.round(((completed + (active?.progress ?? 0) / 100) / batch.tasks.length) * 100);
}

function batchTitle(batch: DownloadBatch) {
  const total = batch.tasks.length;
  const done = batch.tasks.filter((task) => task.status === "done").length;
  if (batch.status === "zipping") return "Preparing zip";
  if (batch.status === "done") return total === 1 ? "Download complete" : `${done} downloads complete`;
  if (batch.status === "error") return "Download failed";
  if (batch.status === "queued") return `Queued · ${total} file${total === 1 ? "" : "s"}`;
  return `Downloading ${done + 1} of ${total}`;
}

export function DownloadQueuePanel() {
  const batches = useDownloadQueue();
  const [open, setOpen] = useState(true);
  if (batches.length === 0) return null;

  return (
    <div className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-3 z-50 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border bg-card text-card-foreground shadow-2xl md:bottom-6 md:right-6">
      {batches.map((batch) => {
        const progress = batchProgress(batch);
        const finished = batch.status === "done" || batch.status === "error";
        return (
          <section key={batch.id} className="border-t first:border-t-0">
            <div className="flex items-center gap-2 px-3 py-2">
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setOpen((value) => !value)}>
                <p className="truncate text-sm font-medium">{batchTitle(batch)}</p>
                <p className="truncate text-xs text-muted-foreground">{batch.label}</p>
              </button>
              <button type="button" className="rounded-md p-1 text-muted-foreground hover:bg-muted" onClick={() => setOpen((value) => !value)} aria-label={open ? "Collapse downloads" : "Expand downloads"}>
                {open ? <ChevronDown className="size-4" /> : <ChevronUp className="size-4" />}
              </button>
              {finished && (
                <button type="button" className="rounded-md p-1 text-muted-foreground hover:bg-muted" onClick={() => dismissDownloadBatch(batch.id)} aria-label="Dismiss download">
                  <X className="size-4" />
                </button>
              )}
            </div>
            <div className="mx-3 mb-2 h-1 overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-primary transition-[width]" style={{ width: `${progress}%` }} />
            </div>
            {open && (
              <ul className="max-h-52 overflow-y-auto border-t">
                {batch.tasks.map((task) => (
                  <li key={task.id} className="flex items-center gap-3 px-3 py-2 text-xs">
                    <span className="min-w-0 flex-1 truncate">{task.name}</span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {task.status === "queued" && "Queued"}
                      {task.status === "active" && `${task.progress}%`}
                      {task.status === "done" && "Done"}
                      {task.status === "error" && "Failed"}
                    </span>
                  </li>
                ))}
                {batch.status === "zipping" && (
                  <li className="px-3 py-2 text-xs text-muted-foreground">Zipping {batch.zipProgress}%</li>
                )}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
