import { and, count, eq, sql } from "drizzle-orm";
import { db } from "@app/shared/db";
import { events, media } from "@app/shared/schema";
import {
  canUseFeature,
  getInitialMediaStatus,
  getMaxMediaCount,
} from "./event-limits.js";
import {
  evaluateUploadQuota,
  GuestUploadRejectedError,
  isEventMediaKey,
} from "./guest-upload-rules.js";

export {
  GuestUploadRejectedError,
  mediaKeyPrefix,
  verifyUploadGrant,
} from "./guest-upload-rules.js";

type EventRow = typeof events.$inferSelect;

export async function insertGuestMedia(input: {
  event: EventRow;
  key: string;
  contentType: string;
  fileSize: number;
  guestName?: string;
  guestId?: string;
  caption?: string;
}) {
  const { event, key, contentType, fileSize, guestName, guestId, caption } =
    input;

  if (!isEventMediaKey(event.id, key)) {
    throw new GuestUploadRejectedError("Invalid upload key");
  }

  return db.transaction(async (tx) => {
    await tx.execute(sql`select id from events where id = ${event.id} for update`);

    const [mediaCountRow] = await tx
      .select({ count: count() })
      .from(media)
      .where(eq(media.eventId, event.id));

    const povActive =
      canUseFeature(event, "pov") &&
      event.povEnabled &&
      event.povMaxPerGuest > 0;

    let guestCount = 0;
    if (povActive && guestId) {
      const [guestCountRow] = await tx
        .select({ count: count() })
        .from(media)
        .where(and(eq(media.eventId, event.id), eq(media.guestId, guestId)));
      guestCount = guestCountRow?.count ?? 0;
    }

    const quota = evaluateUploadQuota({
      mediaCount: mediaCountRow?.count ?? 0,
      maxMediaCount: getMaxMediaCount(event),
      povActive,
      guestId,
      guestCount,
      povMaxPerGuest: event.povMaxPerGuest,
    });

    if (!quota.ok) {
      throw new GuestUploadRejectedError(quota.message);
    }

    const type: "photo" | "video" = contentType.startsWith("video/")
      ? "video"
      : "photo";

    const [record] = await tx
      .insert(media)
      .values({
        eventId: event.id,
        storageKey: key,
        type,
        mimeType: contentType,
        fileSize,
        guestName,
        guestId,
        caption,
        status: getInitialMediaStatus(event),
      })
      .returning();

    return record;
  });
}
