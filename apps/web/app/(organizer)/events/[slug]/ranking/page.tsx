"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { GuestLeaderboard } from "@/components/guest-leaderboard";
import { apiFetch, reportApiError } from "@/lib/api";

export default function EventRankingPage() {
  const params = useParams();
  const slug = params?.slug as string;
  const [votingEnabled, setVotingEnabled] = useState<boolean | null>(null);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    void apiFetch<{ slug: string; votingEnabled?: boolean }[]>("/events")
      .then((events) => {
        if (cancelled) return;
        const found = events.find((event) => event.slug === slug);
        setVotingEnabled(Boolean(found?.votingEnabled));
      })
      .catch((error) => {
        if (cancelled) return;
        reportApiError(error, "Could not load ranking settings");
        setVotingEnabled(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h2 className="font-heading text-2xl font-semibold tracking-tight">Ranking</h2>
        <p className="text-sm text-muted-foreground">
          Approved photos ranked by votes, and participants ranked by the total votes on their approved photos.
        </p>
      </div>
      {votingEnabled === null ? (
        <p className="text-sm text-muted-foreground">Loading ranking…</p>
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
