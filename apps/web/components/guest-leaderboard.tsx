"use client";

import { useEffect, useState } from "react";
import { apiFetch, reportApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";

type PhotoRow = {
  rank: number;
  mediaId: string;
  displayName: string;
  votes: number | null;
  thumbnailUrl: string | null;
};

type ParticipantRow = {
  rank: number;
  displayName: string;
  votes: number | null;
  photoCount: number;
  previewUrl: string | null;
};

export function GuestLeaderboard({
  slug,
  apiBase = "e",
  onOpenPhoto,
}: {
  slug: string;
  apiBase?: "e" | "events";
  onOpenPhoto?: (mediaId: string) => void;
}) {
  const [view, setView] = useState<"photos" | "participants">("photos");
  const [photos, setPhotos] = useState<PhotoRow[]>([]);
  const [participants, setParticipants] = useState<ParticipantRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const path =
          view === "photos"
            ? `/${apiBase}/${slug}/leaderboard/photos?limit=50`
            : `/${apiBase}/${slug}/leaderboard/participants?limit=50`;
        const response = await apiFetch<{ items: PhotoRow[] | ParticipantRow[] }>(path);
        if (cancelled) return;
        if (view === "photos") setPhotos(response.items as PhotoRow[]);
        else setParticipants(response.items as ParticipantRow[]);
      } catch (error) {
        if (!cancelled) reportApiError(error, "Could not load the leaderboard");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [apiBase, slug, view]);

  const rows = view === "photos" ? photos : participants;

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Button type="button" variant={view === "photos" ? "default" : "outline"} className="rounded-full" onClick={() => setView("photos")}>
          Top photos
        </Button>
        <Button type="button" variant={view === "participants" ? "default" : "outline"} className="rounded-full" onClick={() => setView("participants")}>
          Top participants
        </Button>
      </div>
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading leaderboard…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No approved photos are ranked yet.</p>
      ) : view === "photos" ? (
        <ol className="space-y-2">
          {photos.map((row) => (
            <li key={row.mediaId}>
              <button type="button" className="flex w-full items-center gap-3 rounded-2xl border p-2 text-left" onClick={() => onOpenPhoto?.(row.mediaId)}>
                <span className="w-8 text-center text-sm font-bold">{row.rank}</span>
                {row.thumbnailUrl ? (
                  <img src={row.thumbnailUrl} alt="" className="size-14 rounded-lg object-cover" />
                ) : (
                  <span className="size-14 rounded-lg bg-muted" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{row.displayName}</span>
                  {row.votes !== null && <span className="text-xs text-muted-foreground">{row.votes} votes</span>}
                </span>
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <ol className="space-y-2">
          {participants.map((row) => (
            <li key={`${row.rank}-${row.displayName}-${row.photoCount}`} className="flex items-center gap-3 rounded-2xl border p-2">
              <span className="w-8 text-center text-sm font-bold">{row.rank}</span>
              {row.previewUrl ? (
                <img src={row.previewUrl} alt="" className="size-14 rounded-lg object-cover" />
              ) : (
                <span className="size-14 rounded-lg bg-muted" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{row.displayName}</span>
                <span className="text-xs text-muted-foreground">
                  {row.photoCount} approved photo{row.photoCount === 1 ? "" : "s"}
                  {row.votes !== null ? ` · ${row.votes} votes` : ""}
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
