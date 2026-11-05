import { and, eq, gt, isNull } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "@app/shared/db";
import { media, mediaDownloadTickets } from "@app/shared/schema";
import { getSignedDownloadUrl } from "./r2.js";
import { DOWNLOAD_TICKET_TTL_MS } from "./download-ticket-policy.js";

export async function issueDownloadTicket(eventId: string, mediaId: string) {
  const token = nanoid(32);
  const [ticket] = await db
    .insert(mediaDownloadTickets)
    .values({
      token,
      mediaId,
      eventId,
      expiresAt: new Date(Date.now() + DOWNLOAD_TICKET_TTL_MS),
    })
    .returning({ token: mediaDownloadTickets.token });

  return ticket.token;
}

export async function consumeDownloadTicket(input: {
  token: string;
  mediaId: string;
  eventId: string;
}) {
  const now = new Date();

  return db.transaction(async (tx) => {
    const [ticket] = await tx
      .update(mediaDownloadTickets)
      .set({ usedAt: now })
      .where(
        and(
          eq(mediaDownloadTickets.token, input.token),
          eq(mediaDownloadTickets.mediaId, input.mediaId),
          eq(mediaDownloadTickets.eventId, input.eventId),
          isNull(mediaDownloadTickets.usedAt),
          gt(mediaDownloadTickets.expiresAt, now)
        )
      )
      .returning();

    if (!ticket) return null;

    const [item] = await tx
      .select()
      .from(media)
      .where(
        and(
          eq(media.id, input.mediaId),
          eq(media.eventId, input.eventId),
          eq(media.status, "approved")
        )
      );

    if (!item) return null;

    const ext = (item.mimeType ?? "application/octet-stream").split("/")[1] || "bin";
    const url = await getSignedDownloadUrl(
      item.storageKey,
      `${item.id}.${ext}`,
      item.mimeType
    );

    return { url, mimeType: item.mimeType };
  });
}
