"use client";

import { useParams } from "next/navigation";
import { GuestLeaderboard } from "@/components/guest-leaderboard";

export default function EventRankingPage() {
  const params = useParams();
  const slug = params?.slug as string;

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h2 className="font-heading text-2xl font-semibold tracking-tight">Ranking</h2>
        <p className="text-sm text-muted-foreground">
          Approved photos ranked by votes, and participants ranked by the total votes on their approved photos.
        </p>
      </div>
      <GuestLeaderboard slug={slug} apiBase="events" />
    </div>
  );
}
