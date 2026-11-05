import { ApiError } from "@/lib/api";

export const MEDIA_PAGE_SIZE = 30;
export const SLIDESHOW_PREFETCH_REMAINING = 4;
export const MEDIA_PAGE_RETRIES = 3;

export type LoadMoreOptions = {
  force?: boolean;
};

export function isRetryableMediaError(error: unknown) {
  if (!(error instanceof ApiError)) return true;
  return error.status === 408 || error.status === 429 || error.status >= 500;
}

export function mediaPageRetryDelayMs(attempt: number) {
  return Math.min(8000, 1000 * 2 ** attempt);
}

export function waitMs(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

export function appendUniqueById<T extends { id: string }>(
  existing: T[],
  incoming: T[]
): T[] {
  if (incoming.length === 0) return existing;
  const seen = new Set(existing.map((item) => item.id));
  const extra: T[] = [];
  for (const item of incoming) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    extra.push(item);
  }
  return extra.length ? [...existing, ...extra] : existing;
}

export function prependNewerById<T extends { id: string }>(
  existing: T[],
  newestPage: T[]
): T[] {
  if (newestPage.length === 0) return existing;
  if (existing.length === 0) return newestPage;

  const known = new Set(existing.map((item) => item.id));
  const prefix: T[] = [];
  for (const item of newestPage) {
    if (known.has(item.id)) break;
    prefix.push(item);
  }
  return prefix.length ? [...prefix, ...existing] : existing;
}

export function indexOfId<T extends { id: string }>(
  items: T[],
  id: string | null | undefined
) {
  if (!id) return -1;
  return items.findIndex((item) => item.id === id);
}
