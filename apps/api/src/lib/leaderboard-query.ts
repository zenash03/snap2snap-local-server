import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@app/shared/db";
import { media } from "@app/shared/schema";
import { getSignedReadUrl } from "./r2.js";
import { previewStorageKey, thumbnailStorageKey } from "./media-thumbnail.js";
import { voteCountsVisible } from "./competition-rules.js";

type EventShape = {
  id: string;
  showVoteCounts: boolean;
  votingEnabled: boolean;
  leaderboardEnabled: boolean;
  votingDeadline: Date | null;
};

function asRows(result: unknown) {
  if (Array.isArray(result)) return result as Record<string, unknown>[];
  if (result && typeof result === "object" && "rows" in result) {
    return (result as { rows: Record<string, unknown>[] }).rows;
  }
  return [];
}

async function withTimeout<T>(run: (tx: typeof db) => Promise<T>) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL statement_timeout = '3000'`);
    return run(tx as unknown as typeof db);
  });
}

export async function photoLeaderboard(event: EventShape, limit: number, offset: number, includeIds: boolean) {
  const showVotes = voteCountsVisible(event);
  const result = await withTimeout((tx) =>
    tx.execute(sql`
      SELECT id, guest_name, likes_count, thumbnail_key, preview_key, storage_key, mime_type,
             RANK() OVER (ORDER BY likes_count DESC) AS rank
      FROM media
      WHERE event_id = ${event.id}
        AND status = 'approved'
        AND type = 'photo'
      ORDER BY rank ASC, created_at ASC
      LIMIT ${limit} OFFSET ${offset}
    `)
  );

  const items = await Promise.all(
    asRows(result).map(async (row) => {
      const storageKey = String(row.storage_key);
      const thumbKey = (row.thumbnail_key as string | null) ?? thumbnailStorageKey(storageKey);
      const previewKey = (row.preview_key as string | null) ?? previewStorageKey(storageKey);
      const thumbnailUrl = await getSignedReadUrl(thumbKey);
      return {
        rank: Number(row.rank),
        mediaId: String(row.id),
        displayName: (row.guest_name as string | null)?.trim() || "Guest",
        votes: showVotes ? Number(row.likes_count ?? 0) : null,
        thumbnailUrl,
        previewUrl: await getSignedReadUrl(previewKey),
        ...(includeIds ? {} : {}),
      };
    })
  );

  return { items, showVoteCounts: showVotes };
}

export async function participantLeaderboard(
  event: EventShape,
  limit: number,
  offset: number,
  includeIds: boolean
) {
  const showVotes = voteCountsVisible(event);
  const result = await withTimeout((tx) =>
    tx.execute(sql`
      SELECT guest_id,
             MAX(guest_name) AS display_name,
             SUM(likes_count)::int AS votes,
             COUNT(*)::int AS photo_count,
             RANK() OVER (ORDER BY SUM(likes_count) DESC) AS rank
      FROM media
      WHERE event_id = ${event.id}
        AND status = 'approved'
        AND type = 'photo'
        AND guest_id IS NOT NULL
      GROUP BY guest_id
      ORDER BY rank ASC, display_name ASC
      LIMIT ${limit} OFFSET ${offset}
    `)
  );
  const rows = asRows(result);
  const guestIds = rows.map((row) => String(row.guest_id));
  const previews = new Map<string, string | null>();
  if (guestIds.length > 0) {
    const photos = await db
      .select({
        guestId: media.guestId,
        storageKey: media.storageKey,
        thumbnailKey: media.thumbnailKey,
        likesCount: media.likesCount,
      })
      .from(media)
      .where(
        and(
          eq(media.eventId, event.id),
          eq(media.status, "approved"),
          eq(media.type, "photo"),
          inArray(media.guestId, guestIds)
        )
      )
      .orderBy(desc(media.likesCount));
    for (const photo of photos) {
      if (!photo.guestId || previews.has(photo.guestId)) continue;
      const key = photo.thumbnailKey ?? thumbnailStorageKey(photo.storageKey);
      previews.set(photo.guestId, await getSignedReadUrl(key));
    }
  }

  return {
    showVoteCounts: showVotes,
    items: rows.map((row) => {
      const guestId = String(row.guest_id);
      return {
        rank: Number(row.rank),
        displayName: (row.display_name as string | null)?.trim() || "Guest",
        votes: showVotes ? Number(row.votes ?? 0) : null,
        photoCount: Number(row.photo_count ?? 0),
        previewUrl: previews.get(guestId) ?? null,
        ...(includeIds ? { guestId } : {}),
      };
    }),
  };
}
