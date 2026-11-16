"use client";

import Link from "next/link";
import { GuestLeaderboard } from "@/components/guest-leaderboard";
import { useEventRoute } from "@/components/organizer/event-route-context";
import { EventRankingContentSkeleton } from "@/components/organizer/organizer-loading-skeletons";

export default function EventRankingPage() {
  const { slug, event, eventReady } = useEventRoute();
  const votingEnabled = eventReady ? Boolean(event?.votingEnabled) : null;

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h2 className="font-heading text-2xl font-semibold tracking-tight">Ranking</h2>
        <p className="text-sm text-muted-foreground">
          Approved photos ranked by votes, and participants ranked by the total votes on their approved photos.
        </p>
      </div>
      {votingEnabled === null ? (
        <EventRankingContentSkeleton />
      ) : votingEnabled ? (
        <GuestLeaderboard slug={slug} apiBase="events" />
      ) : (
        <div className="rounded-2xl border bg-muted/30 px-4 py-5">
          <p className="text-sm font-medium">Ranking is inactive</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Voting is off for this event, so there is no ranking list.
          </p>
          <Link
            href={`/events/${slug}/settings?tab=competition`}
            className="mt-3 inline-flex text-sm font-medium text-primary hover:underline"
          >
            Activate ranking in settings
          </Link>
        </div>
      )}
    </div>
  );
}
