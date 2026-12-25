"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useParams } from "next/navigation";

import {
  fetchOrganizerEvents,
  getOrganizerEventsCache,
  invalidateOrganizerEventsCache,
} from "@/lib/organizer-events";
import type { EventPlan, PaymentStatus } from "@/lib/plans";

export type OrganizerEventRecord = {
  id: string;
  name: string;
  slug: string;
  category?: string;
  plan?: EventPlan;
  paymentStatus?: PaymentStatus;
  eventDate?: string | null;
  coverImageUrl?: string | null;
  coverLayout?: "banner" | "card";
  coverOverlay?: "none" | "gradient";
  mediaCount?: number;
  maxMediaCount?: number;
  votingEnabled?: boolean;
  slideshowStyle?: "classic" | "deck" | "rain" | "mosaic";
  photoWallCoverBackground?: boolean;
  features?: { zipDownload?: boolean; photoWall?: boolean; deleteAll?: boolean };
};

type EventRouteContextValue = {
  slug: string;
  event: OrganizerEventRecord | null;
  eventReady: boolean;
  setEvent: React.Dispatch<React.SetStateAction<OrganizerEventRecord | null>>;
  refreshEvents: () => Promise<OrganizerEventRecord[]>;
};

const EventRouteContext = createContext<EventRouteContextValue | null>(null);

export function EventRouteProvider({ children }: { children: ReactNode }) {
  const params = useParams();
  const slug = params?.slug as string;
  const [event, setEvent] = useState<OrganizerEventRecord | null>(null);
  const [eventReady, setEventReady] = useState(false);
  const [loadedSlug, setLoadedSlug] = useState<string | null>(null);

  // When the slug changes, show the cached event straight away (or a
  // loading state) before the fresh list arrives.
  if (loadedSlug !== slug) {
    setLoadedSlug(slug);
    const cached = getOrganizerEventsCache<OrganizerEventRecord[]>();
    const cachedEvent = cached?.find((item) => item.slug === slug) ?? null;
    setEvent(cachedEvent);
    setEventReady(Boolean(cachedEvent));
  }

  const syncFromList = useCallback(
    (events: OrganizerEventRecord[]) => {
      setEvent(events.find((item) => item.slug === slug) ?? null);
      setEventReady(true);
    },
    [slug]
  );

  useEffect(() => {
    let cancelled = false;

    void fetchOrganizerEvents<OrganizerEventRecord[]>().then((events) => {
      if (cancelled) return;
      syncFromList(events);
    });

    return () => {
      cancelled = true;
    };
  }, [slug, syncFromList]);

  const refreshEvents = useCallback(async () => {
    invalidateOrganizerEventsCache();
    const events = await fetchOrganizerEvents<OrganizerEventRecord[]>({
      force: true,
    });
    syncFromList(events);
    return events;
  }, [syncFromList]);

  const value = useMemo(
    () => ({
      slug,
      event,
      eventReady,
      setEvent,
      refreshEvents,
    }),
    [slug, event, eventReady, refreshEvents]
  );

  return (
    <EventRouteContext.Provider value={value}>
      {children}
    </EventRouteContext.Provider>
  );
}

export function useEventRoute() {
  const ctx = useContext(EventRouteContext);
  if (!ctx) {
    throw new Error("useEventRoute must be used within EventRouteProvider");
  }
  return ctx;
}