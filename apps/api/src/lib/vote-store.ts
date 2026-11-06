import { and, eq, sql } from "drizzle-orm";
import { db } from "@app/shared/db";
import { media, mediaLikes } from "@app/shared/schema";

function isUniqueViolation(error: unknown) {
  const candidates = [error, (error as { cause?: unknown })?.cause];
  return candidates.some(
    (candidate) =>
      typeof candidate === "object" &&
      candidate !== null &&
      "code" in candidate &&
      (candidate as { code?: string }).code === "23505"
  );
}

export async function insertLike(mediaId: string, guestId: string) {
  return db.transaction(async (tx) => {
    try {
      const inserted = await tx
        .insert(mediaLikes)
        .values({ mediaId, guestId })
        .onConflictDoNothing({
          target: [mediaLikes.mediaId, mediaLikes.guestId],
        })
        .returning({ id: mediaLikes.id });

      if (inserted.length === 0) {
        const [current] = await tx
          .select({ likesCount: media.likesCount })
          .from(media)
          .where(eq(media.id, mediaId));
        return { likesCount: current?.likesCount ?? 0, liked: true, created: false };
      }
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const [current] = await tx
        .select({ likesCount: media.likesCount })
        .from(media)
        .where(eq(media.id, mediaId));
      return { likesCount: current?.likesCount ?? 0, liked: true, created: false };
    }

    const [updated] = await tx
      .update(media)
      .set({ likesCount: sql`${media.likesCount} + 1` })
      .where(eq(media.id, mediaId))
      .returning({ likesCount: media.likesCount });

    return { likesCount: updated?.likesCount ?? 0, liked: true, created: true };
  });
}

export async function deleteLike(mediaId: string, guestId: string) {
  return db.transaction(async (tx) => {
    const removed = await tx
      .delete(mediaLikes)
      .where(and(eq(mediaLikes.mediaId, mediaId), eq(mediaLikes.guestId, guestId)))
      .returning({ id: mediaLikes.id });

    if (removed.length === 0) {
      const [current] = await tx
        .select({ likesCount: media.likesCount })
        .from(media)
        .where(eq(media.id, mediaId));
      return { likesCount: current?.likesCount ?? 0, liked: false, removed: false };
    }

    const [updated] = await tx
      .update(media)
      .set({ likesCount: sql`GREATEST(${media.likesCount} - 1, 0)` })
      .where(eq(media.id, mediaId))
      .returning({ likesCount: media.likesCount });

    return { likesCount: updated?.likesCount ?? 0, liked: false, removed: true };
  });
}
