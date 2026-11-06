import { useEffect, useState } from "react";
import JSZip from "jszip";
import { saveAs } from "file-saver";

export type DownloadTaskStatus = "queued" | "active" | "done" | "error";

export type DownloadTask = {
  id: string;
  name: string;
  progress: number;
  status: DownloadTaskStatus;
};

export type DownloadBatchStatus = "queued" | "running" | "zipping" | "done" | "error";

export type DownloadBatch = {
  id: string;
  label: string;
  status: DownloadBatchStatus;
  zipProgress: number;
  tasks: DownloadTask[];
};

type TaskRunner = {
  name: string;
  load: (onProgress: (percent: number) => void) => Promise<Blob>;
};

type InternalTask = DownloadTask & { load: TaskRunner["load"] };

type InternalBatch = Omit<DownloadBatch, "tasks"> & {
  zipName?: string;
  tasks: InternalTask[];
};

let batches: InternalBatch[] = [];
let pumping = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function patchBatch(id: string, update: (batch: InternalBatch) => InternalBatch) {
  batches = batches.map((batch) => (batch.id === id ? update(batch) : batch));
  emit();
}

function patchTask(batchId: string, taskId: string, update: (task: InternalTask) => InternalTask) {
  patchBatch(batchId, (batch) => ({
    ...batch,
    tasks: batch.tasks.map((task) => (task.id === taskId ? update(task) : task)),
  }));
}

function publicBatches(): DownloadBatch[] {
  return batches.map(({ zipName: _zipName, tasks, ...batch }) => ({
    ...batch,
    tasks: tasks.map(({ load: _load, ...task }) => task),
  }));
}

async function pump() {
  if (pumping) return;
  pumping = true;
  try {
    while (true) {
      const next = batches.find((batch) => batch.status === "queued");
      if (!next) break;
      patchBatch(next.id, (batch) => ({ ...batch, status: "running" }));
      const files: { name: string; blob: Blob }[] = [];

      for (const task of next.tasks) {
        patchTask(next.id, task.id, (current) => ({ ...current, status: "active", progress: 0 }));
        try {
          const blob = await task.load((percent) => {
            patchTask(next.id, task.id, (current) => ({
              ...current,
              progress: Math.max(0, Math.min(100, percent)),
            }));
          });
          files.push({ name: task.name, blob });
          patchTask(next.id, task.id, (current) => ({ ...current, status: "done", progress: 100 }));
        } catch {
          patchTask(next.id, task.id, (current) => ({ ...current, status: "error" }));
        }
      }

      const latest = batches.find((batch) => batch.id === next.id);
      if (!latest) continue;
      if (files.length === 0) {
        patchBatch(next.id, (batch) => ({ ...batch, status: "error" }));
        continue;
      }

      try {
        if (latest.zipName && files.length > 1) {
          patchBatch(next.id, (batch) => ({ ...batch, status: "zipping", zipProgress: 0 }));
          const zip = new JSZip();
          for (const file of files) zip.file(file.name, file.blob);
          const content = await zip.generateAsync({ type: "blob" }, (metadata) => {
            patchBatch(next.id, (batch) => ({
              ...batch,
              zipProgress: Math.round(metadata.percent),
            }));
          });
          saveAs(content, latest.zipName);
        } else {
          for (const file of files) saveAs(file.blob, file.name);
        }
        patchBatch(next.id, (batch) => ({ ...batch, status: "done", zipProgress: 100 }));
      } catch {
        patchBatch(next.id, (batch) => ({ ...batch, status: "error" }));
      }
    }
  } finally {
    pumping = false;
  }
}

export function enqueueDownloads(input: {
  label: string;
  zipName?: string;
  files: TaskRunner[];
}) {
  if (input.files.length === 0) return;
  const batch: InternalBatch = {
    id: crypto.randomUUID(),
    label: input.label,
    zipName: input.zipName,
    status: "queued",
    zipProgress: 0,
    tasks: input.files.map((file) => ({
      id: crypto.randomUUID(),
      name: file.name,
      progress: 0,
      status: "queued",
      load: file.load,
    })),
  };
  batches = [...batches, batch];
  emit();
  void pump();
}

export function dismissDownloadBatch(id: string) {
  batches = batches.filter(
    (batch) => batch.id !== id || (batch.status !== "done" && batch.status !== "error")
  );
  emit();
}

export function useDownloadQueue() {
  const [items, setItems] = useState<DownloadBatch[]>(() => publicBatches());
  useEffect(() => {
    const listener = () => setItems(publicBatches());
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return items;
}
