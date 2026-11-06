import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { jwt, verify as jwtVerify } from "hono/jwt";
import { and, eq } from "drizzle-orm";
import { db } from "@app/shared/db";
import { events, media } from "@app/shared/schema";
import { announceWinnerSchema, leaderboardQuerySchema } from "@app/shared/validators";
import { clampPage, showSnapAttribution, winnerSelectionError } from "../lib/competition-rules.js";
import { consumeSharedRateLimit } from "../lib/distributed-rate-limit.js";
import { ensureBrandedPhoto } from "../lib/branded-photo.js";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { r2, R2_BUCKET, getSignedReadUrl } from "../lib/r2.js";
import { participantLeaderboard, photoLeaderboard } from "../lib/leaderboard-query.js";
import { RATE_LIMIT_POLICY } from "../lib/rate-limit-policy.js";
import { cached, invalidateTtlCache } from "../lib/ttl-cache.js";
import { clientIp } from "../lib/client-ip.js";
import { recordSystemLog } from "../lib/system-log.js";

const JWT_SECRET = process.env.JWT_SECRET || "";

async function hasGalleryAccess(c: { req: { header: (name: string) => string | undefined } }, event: { id: string; slug: string; protected: boolean }) {
  if (!event.protected) return true;
  const token = c.req.header("x-gallery-token");
  if (!token) return false;
  try {
    const payload = await jwtVerify(token, JWT_SECRET, "HS256");
    return payload.scope === "gallery" && payload.sub === event.id && payload.slug === event.slug;
  } catch {
    return false;
  }
}

async function publicEvent(slug: string) {
  const [event] = await db.select().from(events).where(eq(events.slug, slug)).limit(1);
  return event ?? null;
}

function cacheKey(eventId: string, kind: string, limit: number, offset: number) {
  return `lb:${eventId}:${kind}:${limit}:${offset}`;
}

export const publicLeaderboardRoutes = new Hono()
  .get("/:slug/leaderboard/photos", zValidator("query", leaderboardQuerySchema), async (c) => {
    const slug = c.req.param("slug");
    const event = await publicEvent(slug);
    if (!event || !event.leaderboardEnabled) return c.json({ error: "Leaderboard not found" }, 404);
    if (!(await hasGalleryAccess(c, event))) return c.json({ error: "Gallery is protected" }, 403);
    const shared = await consumeSharedRateLimit(
      `leaderboard:${event.id}`,
      RATE_LIMIT_POLICY.leaderboardPerEventPerMinute
    );
    if (!shared.allowed) {
      c.header("Retry-After", String(shared.retryAfterSeconds));
      return c.json({ error: "Too many leaderboard requests. Please wait a moment and try again." }, 429);
    }
    const page = clampPage(c.req.valid("query").limit, c.req.valid("query").offset);
    const payload = await cached(cacheKey(event.id, "photos", page.limit, page.offset), 15_000, () =>
      photoLeaderboard(event, page.limit, page.offset, false)
    );
    return c.json(payload);
  })
  .get("/:slug/leaderboard/participants", zValidator("query", leaderboardQuerySchema), async (c) => {
    const slug = c.req.param("slug");
    const event = await publicEvent(slug);
    if (!event || !event.leaderboardEnabled) return c.json({ error: "Leaderboard not found" }, 404);
    if (!(await hasGalleryAccess(c, event))) return c.json({ error: "Gallery is protected" }, 403);
    const shared = await consumeSharedRateLimit(
      `leaderboard:${event.id}`,
      RATE_LIMIT_POLICY.leaderboardPerEventPerMinute
    );
    if (!shared.allowed) {
      c.header("Retry-After", String(shared.retryAfterSeconds));
      return c.json({ error: "Too many leaderboard requests. Please wait a moment and try again." }, 429);
    }
    const page = clampPage(c.req.valid("query").limit, c.req.valid("query").offset);
    const payload = await cached(
      cacheKey(event.id, "participants", page.limit, page.offset),
      15_000,
      () => participantLeaderboard(event, page.limit, page.offset, false)
    );
    return c.json(payload);
  })
  .get("/:slug/winner", async (c) => {
    const event = await publicEvent(c.req.param("slug"));
    if (!event || !event.winnerAnnouncedAt || !event.winnerKind) {
      return c.json({ winner: null });
    }
    if (!(await hasGalleryAccess(c, event))) return c.json({ error: "Gallery is protected" }, 403);
    let thumbnailUrl: string | null = null;
    if (event.winnerMediaId) {
      const [item] = await db
        .select({ thumbnailKey: media.thumbnailKey, storageKey: media.storageKey, status: media.status })
        .from(media)
        .where(and(eq(media.id, event.winnerMediaId), eq(media.eventId, event.id)))
        .limit(1);
      if (item && item.status === "approved") {
        thumbnailUrl = await getSignedReadUrl(item.thumbnailKey ?? `${item.storageKey}.thumb.jpg`);
      }
    }
    return c.json({
      winner: {
        kind: event.winnerKind,
        displayName: event.winnerDisplayName || "Guest",
        announcedAt: event.winnerAnnouncedAt,
        mediaId: event.winnerKind === "photo" ? event.winnerMediaId : null,
        thumbnailUrl,
        attribution: showSnapAttribution(event),
      },
    });
  })
  .get("/:slug/media/:id/branded", async (c) => {
    const event = await publicEvent(c.req.param("slug"));
    if (!event) return c.json({ error: "Event not found" }, 404);
    if (!(await hasGalleryAccess(c, event))) return c.json({ error: "Gallery is protected" }, 403);
    const [item] = await db
      .select()
      .from(media)
      .where(
        and(
          eq(media.id, c.req.param("id")),
          eq(media.eventId, event.id),
          eq(media.status, "approved"),
          eq(media.type, "photo")
        )
      )
      .limit(1);
    if (!item) return c.json({ error: "Media not found" }, 404);

    let logoBytes: Buffer | null = null;
    if (event.coverImageKey) {
      try {
        const logo = await r2.send(
          new GetObjectCommand({ Bucket: R2_BUCKET, Key: event.coverImageKey })
        );
        if (logo.Body) logoBytes = Buffer.from(await logo.Body.transformToByteArray());
      } catch {
        logoBytes = null;
      }
    }

    const brandedKey = await ensureBrandedPhoto({
      mediaId: item.id,
      storageKey: item.storageKey,
      previewKey: item.previewKey,
      brandedKey: item.brandedKey,
      fileSize: item.fileSize,
      eventName: event.name,
      hashtag: event.hashtag,
      plan: event.plan,
      paymentStatus: event.paymentStatus,
      hideAttribution: event.hideAttribution,
      logoBytes,
    });
    if (!brandedKey) return c.json({ status: "pending" }, 202);
    const url = await getSignedReadUrl(brandedKey);
    return c.json({
      status: "ready",
      url,
      attribution: showSnapAttribution(event),
    });
  });

export const organizerLeaderboardRoutes = new Hono()
  .get("/:slug/leaderboard/photos", jwt({ secret: JWT_SECRET, alg: "HS256" }), zValidator("query", leaderboardQuerySchema), async (c) => {
    const { sub: organizerId } = c.get("jwtPayload") as { sub: string };
    const event = await publicEvent(c.req.param("slug"));
    if (!event || event.organizerId !== organizerId) return c.json({ error: "Event not found" }, 404);
    const page = clampPage(c.req.valid("query").limit, c.req.valid("query").offset);
    return c.json(await photoLeaderboard(event, page.limit, page.offset, true));
  })
  .get("/:slug/leaderboard/participants", jwt({ secret: JWT_SECRET, alg: "HS256" }), zValidator("query", leaderboardQuerySchema), async (c) => {
    const { sub: organizerId } = c.get("jwtPayload") as { sub: string };
    const event = await publicEvent(c.req.param("slug"));
    if (!event || event.organizerId !== organizerId) return c.json({ error: "Event not found" }, 404);
    const page = clampPage(c.req.valid("query").limit, c.req.valid("query").offset);
    return c.json(await participantLeaderboard(event, page.limit, page.offset, true));
  })
  .post("/:slug/winner", jwt({ secret: JWT_SECRET, alg: "HS256" }), zValidator("json", announceWinnerSchema), async (c) => {
    const { sub: organizerId } = c.get("jwtPayload") as { sub: string };
    const slug = c.req.param("slug");
    const event = await publicEvent(slug);
    if (!event) return c.json({ error: "Event not found" }, 404);
    if (event.organizerId !== organizerId) {
      recordSystemLog({
        level: "warn",
        category: "unauthorized_event",
        message: "Rejected winner announcement for an event the caller does not own",
        clientIp: clientIp(c),
        eventSlug: slug,
      });
      return c.json({ error: "Event not found" }, 404);
    }

    const body = c.req.valid("json");
    if (body.kind === "photo") {
      const [item] = await db
        .select()
        .from(media)
        .where(eq(media.id, body.mediaId!))
        .limit(1);
      const error = winnerSelectionError({
        ownerId: event.organizerId,
        actorId: organizerId,
        mediaEventId: item?.eventId,
        eventId: event.id,
        status: item?.status,
        kind: "photo",
      });
      if (error || !item) return c.json({ error: error ?? "Media not found" }, 400);
      const [updated] = await db
        .update(events)
        .set({
          winnerKind: "photo",
          winnerMediaId: item.id,
          winnerGuestId: item.guestId,
          winnerDisplayName: item.guestName?.trim() || "Guest",
          winnerAnnouncedAt: new Date(),
        })
        .where(eq(events.id, event.id))
        .returning({
          winnerKind: events.winnerKind,
          winnerDisplayName: events.winnerDisplayName,
          winnerAnnouncedAt: events.winnerAnnouncedAt,
          winnerMediaId: events.winnerMediaId,
        });
      invalidateTtlCache(`lb:${event.id}`);
      return c.json({ winner: updated });
    }

    const [countRow] = await db
      .select({ id: media.id, guestName: media.guestName })
      .from(media)
      .where(
        and(
          eq(media.eventId, event.id),
          eq(media.guestId, body.guestId!),
          eq(media.status, "approved"),
          eq(media.type, "photo")
        )
      )
      .limit(1);
    const error = winnerSelectionError({
      ownerId: event.organizerId,
      actorId: organizerId,
      eventId: event.id,
      kind: "participant",
      approvedPhotoCount: countRow ? 1 : 0,
    });
    if (error) return c.json({ error }, 400);
    const [updated] = await db
      .update(events)
      .set({
        winnerKind: "participant",
        winnerMediaId: null,
        winnerGuestId: body.guestId,
        winnerDisplayName: countRow?.guestName?.trim() || "Guest",
        winnerAnnouncedAt: new Date(),
      })
      .where(eq(events.id, event.id))
      .returning({
        winnerKind: events.winnerKind,
        winnerDisplayName: events.winnerDisplayName,
        winnerAnnouncedAt: events.winnerAnnouncedAt,
        winnerMediaId: events.winnerMediaId,
      });
    invalidateTtlCache(`lb:${event.id}`);
    return c.json({ winner: updated });
  });
