import { apiFetch } from "@/lib/api";

const CACHE_TTL_MS = 60_000;

type EventsCache = {
  data: unknown[];
  fetchedAt: number;
};

let cache: EventsCache | null = null;
let inflight: Promise<unknown[]> | null = null;

export function invalidateOrganizerEventsCache() {
  cache = null;
}

export function getOrganizerEventsCache<T = unknown[]>(): T | null {
  if (!cache) return null;
  if (Date.now() - cache.fetchedAt >= CACHE_TTL_MS) return null;
  return cache.data as T;
}

export async function fetchOrganizerEvents<T = unknown[]>(options?: {
  force?: boolean;
}): Promise<T> {
  const force = options?.force ?? false;
  const now = Date.now();

  if (!force && cache && now - cache.fetchedAt < CACHE_TTL_MS) {
    return cache.data as T;
  }

  if (!force && inflight) {
    return inflight as Promise<T>;
  }

  inflight = apiFetch<unknown[]>("/events")
    .then((data) => {
      cache = { data, fetchedAt: Date.now() };
      return data;
    })
    .finally(() => {
      inflight = null;
    });

  return inflight as Promise<T>;
}