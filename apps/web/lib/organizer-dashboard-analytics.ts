import { apiFetch } from "@/lib/api";

const CACHE_TTL_MS = 5_000;

export type OrganizerDashboardAnalytics = {
  summary: {
    eventCount: number;
    mediaCount: number;
    contributorCount: number;
    pendingMediaCount: number;
    approvedMediaCount: number;
    rejectedMediaCount: number;
  };
  events: Array<{
    id: string;
    slug: string;
    name: string;
    eventDate: string | null;
    mediaCount: number;
    contributorCount: number;
    pendingMediaCount: number;
    approvedMediaCount: number;
    rejectedMediaCount: number;
  }>;
  activity: Array<{
    date: string;
    uploads: number;
  }>;
};

type AnalyticsCache = {
  data: OrganizerDashboardAnalytics;
  fetchedAt: number;
};

let cache: AnalyticsCache | null = null;
let inflight: Promise<OrganizerDashboardAnalytics> | null = null;

export function invalidateOrganizerDashboardAnalyticsCache() {
  cache = null;
}

export function getOrganizerDashboardAnalyticsCache(): OrganizerDashboardAnalytics | null {
  if (!cache) return null;
  if (Date.now() - cache.fetchedAt >= CACHE_TTL_MS) return null;
  return cache.data;
}

export async function fetchOrganizerDashboardAnalytics(options?: {
  force?: boolean;
}): Promise<OrganizerDashboardAnalytics> {
  const force = options?.force ?? false;
  const now = Date.now();

  if (!force && cache && now - cache.fetchedAt < CACHE_TTL_MS) {
    return cache.data;
  }

  if (!force && inflight) {
    return inflight;
  }

  inflight = apiFetch<OrganizerDashboardAnalytics>("/dashboard/analytics")
    .then((data) => {
      cache = { data, fetchedAt: Date.now() };
      return data;
    })
    .finally(() => {
      inflight = null;
    });

  return inflight;
}