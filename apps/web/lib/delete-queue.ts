import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

export type DeleteBatchStatus = "queued" | "running" | "done" | "error";

export type DeleteBatch = {
  id: string;
  label: string;
  status: DeleteBatchStatus;
  deleted: number;
  total: number;
  failed: number;
  popupOpen: boolean;
};

type InternalBatch = DeleteBatch & {
  slug: string;
  ids: string[];
  onDeleted?: (ids: string[]) => void;
};

const CHUNK = 40;
const MAX_ATTEMPTS = 3;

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

function publicBatches(): DeleteBatch[] {
  return batches.map(({ slug: _slug, ids: _ids, onDeleted: _onDeleted, ...batch }) => batch);
}

async function deleteChunk(slug: string, ids: string[]) {
  return apiFetch<{ deleted: string[]; failed: string[] }>(`/events/${slug}/media/delete`, {
    method: "POST",
    body: JSON.stringify({ ids }),
  });
}

export async function purgeEventMediaStorage(slug: string) {
  return apiFetch<{ deleted: number }>(`/events/${slug}/media/purge-storage`, {
    method: "POST",
  });
}

async function pump() {
  if (pumping) return;
  pumping = true;
  try {
    while (true) {
      const next = batches.find((batch) => batch.status === "queued");
      if (!next) break;
      patchBatch(next.id, (batch) => ({ ...batch, status: "running" }));
      const pending = [...next.ids];
      const attempts = new Map<string, number>();
      const failedFinal: string[] = [];
      let deleted = 0;

      while (pending.length > 0) {
        const chunk = pending.splice(0, CHUNK);
        let result: { deleted: string[]; failed: string[] };
        try {
          result = await deleteChunk(next.slug, chunk);
        } catch {
          result = { deleted: [], failed: chunk };
        }
        const deletedSet = new Set(result.deleted ?? []);
        const failedSet = new Set(result.failed ?? []);
        for (const id of chunk) {
          if (!deletedSet.has(id) && !failedSet.has(id)) failedSet.add(id);
        }
        deleted += deletedSet.size;
        if (deletedSet.size > 0) next.onDeleted?.([...deletedSet]);
        const retry: string[] = [];
        for (const id of failedSet) {
          const count = (attempts.get(id) ?? 0) + 1;
          attempts.set(id, count);
          if (count < MAX_ATTEMPTS) retry.push(id);
          else failedFinal.push(id);
        }
        pending.push(...retry);
        patchBatch(next.id, (batch) => ({
          ...batch,
          deleted,
          failed: failedFinal.length,
        }));
      }

      try {
        await purgeEventMediaStorage(next.slug);
      } catch (err) {
        console.error("purgeEventStorage failed", next.slug, err);
      }

      patchBatch(next.id, (batch) => ({
        ...batch,
        deleted,
        failed: failedFinal.length,
        status: failedFinal.length > 0 ? "error" : "done",
      }));
    }
  } finally {
    pumping = false;
  }
}

export function enqueueDeletes(input: {
  label: string;
  slug: string;
  ids: string[];
  onDeleted?: (ids: string[]) => void;
}) {
  if (input.ids.length === 0) return;
  const batch: InternalBatch = {
    id: crypto.randomUUID(),
    label: input.label,
    slug: input.slug,
    ids: input.ids,
    status: "queued",
    deleted: 0,
    total: input.ids.length,
    failed: 0,
    popupOpen: true,
    onDeleted: input.onDeleted,
  };
  batches = [...batches, batch];
  emit();
  void pump();
}

export function hideDeletePopup(id: string) {
  const batch = batches.find((item) => item.id === id);
  if (!batch) return;
  if (batch.status === "done" || batch.status === "error") {
    batches = batches.filter((item) => item.id !== id);
  } else {
    batches = batches.map((item) => (item.id === id ? { ...item, popupOpen: false } : item));
  }
  emit();
}

export function dismissDeleteBatch(id: string) {
  batches = batches.filter(
    (batch) => batch.id !== id || (batch.status !== "done" && batch.status !== "error")
  );
  emit();
}

export function useDeleteQueue() {
  const [items, setItems] = useState<DeleteBatch[]>(() => publicBatches());
  useEffect(() => {
    const listener = () => setItems(publicBatches());
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return items;
}
