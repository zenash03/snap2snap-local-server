import { DEFAULT_THEME_ID } from "@app/shared/themes";
import { findPublishedTheme, resolveEventTheme } from "../lib/theme-catalog.js";
import { themeImageUrls } from "../lib/theme-assets.js";
import { Hono, type Context } from "hono";
import { zValidator } from "@hono/zod-validator";
import { jwt, sign, verify as jwtVerify } from "hono/jwt";
import { nanoid } from "nanoid";
import { db } from "@app/shared/db";
import { media, events, mediaLikes } from "@app/shared/schema";
import {
  coverUploadSchema,
  frameUploadSchema,
  createEventSchema,
  updateEventSchema,
  uploadMediaUrlSchema,
  createMediaSchema,
  unlockEventSchema,
  listEventsQuerySchema,
  guestMediaQuerySchema,
  likeMediaSchema,
  deleteEventMediaSchema,
} from "@app/shared/validators";
import { count, desc, eq, gt, lt, and, sql, or, ilike, inArray, type SQLWrapper } from "drizzle-orm";
import { contentMatchesDeclared } from "../lib/media-sniff.js";
import { consumeSharedRateLimit } from "../lib/distributed-rate-limit.js";
import { RATE_LIMIT_POLICY } from "../lib/rate-limit-policy.js";
import { deleteLike, insertLike } from "../lib/vote-store.js";
import { invalidateTtlCache } from "../lib/ttl-cache.js";
import {
  competitionModeEnabled,
  evaluateVote,
  showSnapAttribution,
  voteCountsVisible,
} from "../lib/competition-rules.js";
import { guestWriteAllowed, readGuestSession } from "../lib/guest-session.js";
import { clientIp } from "../lib/client-ip.js";
import { recordSystemLog } from "../lib/system-log.js";
import { R2_BUCKET, getSignedReadUrl, getSignedUploadUrl, r2 } from "../lib/r2.js";
import { presentGalleryMedia, presentGuestMedia } from "../lib/media-present.js";
import { isPhotoMime } from "../lib/media-thumbnail.js";
import { schedulePhotoVariantsIfNeeded } from "../lib/ensure-photo-variants.js";
import { deleteMediaObjects, purgeR2Prefix } from "../lib/media-storage.js";
import {
  GuestUploadRejectedError,
  insertGuestMedia,
  mediaKeyPrefix,
  verifyUploadGrant,
} from "../lib/guest-upload.js";
import {
  consumeDownloadTicket,
  issueDownloadTicket,
} from "../lib/download-tickets.js";
import { scheduleBackground } from "../lib/schedule-background.js";
import { ensureFramedPhoto, framePreviewPng, frameStamp, framedObjectKey } from "../lib/framed-photo.js";
import { hashPassword, verifyPassword } from "../lib/password.js";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import crypto from "node:crypto";
import {
  canUseFeature,
  clampUploadsDeadline,
  effectiveUploadsDeadline,
  getUploadWindowMonths,
  maxUploadsDeadline,
  featureFlags,
  getMaxMediaCount,
  guestUploadsOpen,
} from "../lib/event-limits.js";
import { refreshPlanCatalog } from "../lib/plan-catalog.js";

const JWT_SECRET = process.env.JWT_SECRET!;

type EventRow = typeof events.$inferSelect;

const NEW_EVENT = {
  plan: "free",
  paymentStatus: "free",
} as EventRow;

const PLAN_FEATURE_ERRORS = {
  passwordProtection: "Password protection requires a Premium or Pro plan",
  customization: "Theme customization requires a Premium or Pro plan",
  zipDownload: "ZIP download requires a Premium or Pro plan",
  guestLikes: "Guest likes require a Premium or Pro plan",
  pov: "POV mode requires a Pro plan",
  revealDate: "Gallery reveal date requires a Pro plan",
  moderation: "Media moderation requires a Premium or Pro plan",
  photoWall: "Live photo wall is not included on this plan",
  deleteAll: "Delete all is not included on this plan",
} as const;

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

function wantsCustomization(body: {
  primaryColor?: string;
  backgroundVariant?: string;
  coverLayout?: string;
  coverOverlay?: string;
}) {
  return (
    (body.primaryColor !== undefined && body.primaryColor !== "#ffffff") ||
    (body.backgroundVariant !== undefined && body.backgroundVariant !== "dark") ||
    (body.coverLayout !== undefined && body.coverLayout !== "banner") ||
    (body.coverOverlay !== undefined && body.coverOverlay !== "none")
  );
}

/**
 * Checks a requested theme id: it must exist and be published. Any theme can
 * be saved on any plan; a paid one only reaches guests once the event is on
 * Premium/Pro (see resolveEventTheme). Returns an error message, or null.
 */
async function themeProblem(themeId: string | undefined): Promise<string | null> {
  if (themeId === undefined) return null;
  return (await findPublishedTheme(themeId)) ? null : "This theme isn't available";
}

async function hasGalleryAccess(c: Context, event: EventRow): Promise<boolean> {
  if (!event.protected) return true;

  const token = c.req.header("X-Gallery-Token");
  if (!token) return false;

  try {
    const payload = await jwtVerify(token, JWT_SECRET, "HS256");
    return (
      payload.scope === "gallery" &&
      payload.sub === event.id &&
      payload.slug === event.slug
    );
  } catch {
    return false;
  }
}

async function loadPlanCatalog(_c: Context, next: () => Promise<void>) {
  await refreshPlanCatalog();
  await next();
}

export const eventRoutes = new Hono()
  .use("*", loadPlanCatalog)
  .post(
    "/",
    jwt({ secret: JWT_SECRET, alg: "HS256" }),
    zValidator("json", createEventSchema),
    async (c) => {
      const { sub: organizerId } = c.get("jwtPayload") as { sub: string };
      const body = c.req.valid("json");

      if (body.plan && body.plan !== "free") {
        return c.json(
          { error: "Upgrade your event through checkout to use a paid plan" },
          403
        );
      }

      if (body.protected && !canUseFeature(NEW_EVENT, "passwordProtection")) {
        return c.json({ error: PLAN_FEATURE_ERRORS.passwordProtection }, 403);
      }

      if (wantsCustomization(body) && !canUseFeature(NEW_EVENT, "customization")) {
        return c.json({ error: PLAN_FEATURE_ERRORS.customization }, 403);
      }

      const newThemeProblem = await themeProblem(body.template);
      if (newThemeProblem) {
        return c.json({ error: newThemeProblem }, 400);
      }

      if (body.povEnabled && !canUseFeature(NEW_EVENT, "pov")) {
        return c.json({ error: PLAN_FEATURE_ERRORS.pov }, 403);
      }

      if (body.povRevealAt && !canUseFeature(NEW_EVENT, "revealDate")) {
        return c.json({ error: PLAN_FEATURE_ERRORS.revealDate }, 403);
      }

      if (body.protected && !body.password) {
        return c.json(
          { error: "Password is required when gallery protection is enabled" },
          400
        );
      }

      const createdAt = new Date();
      const windowSubject = {
        createdAt,
        eventDate: body.eventDate ? new Date(body.eventDate) : null,
        plan: "free" as const,
        paymentStatus: "free" as const,
      };
      const uploadsDeadline = body.uploadsDeadline
        ? clampUploadsDeadline(windowSubject, new Date(body.uploadsDeadline))
        : maxUploadsDeadline(windowSubject);

      const [event] = await db
        .insert(events)
        .values({
          slug: nanoid(12),
          name: body.name ?? "Untitled Event",
          category: body.category ?? "other",
          eventDate: body.eventDate ? new Date(body.eventDate) : null,
          coverImageKey: null,
          organizerId,
          createdAt,
          uploadsDeadline,
        
          protected: body.protected ?? false,
          protectedPasswordHash: body.password
            ? hashPassword(body.password)
            : null,
        
          primaryColor: body.primaryColor ?? "#ffffff",
          backgroundVariant: body.backgroundVariant ?? "dark",
          template: body.template ?? DEFAULT_THEME_ID,
          povEnabled: body.povEnabled ?? false,
          povMaxPerGuest: body.povMaxPerGuest ?? 0,
          povRevealAt: body.povRevealAt
            ? new Date(body.povRevealAt)
            : null,
          coverLayout: body.coverLayout ?? "banner",
          coverOverlay: body.coverOverlay ?? "none",
          slideshowStyle: body.slideshowStyle ?? "classic",
        
          plan: "free",
          paymentStatus: "free",
          paidAt: null,
          maxMediaCount: getMaxMediaCount(NEW_EVENT),
        })
        .returning();

      const { protectedPasswordHash, ...safeEvent } = event;
      return c.json(
        {
          ...safeEvent,
          hasPassword: Boolean(protectedPasswordHash),
          maxMediaCount: getMaxMediaCount(event),
          uploadsDeadline: effectiveUploadsDeadline(event).toISOString(),
          features: featureFlags(event),
        },
        201
      );
    }
  )
  .get("/", jwt({ secret: JWT_SECRET, alg: "HS256" }), zValidator("query", listEventsQuerySchema), async (c) => {
    const { sub: organizerId } = c.get("jwtPayload") as { sub: string };
    const { q, uploads, protection } = c.req.valid("query");

    const conditions = [eq(events.organizerId, organizerId)];

    if (q) {
      const pattern = `%${q}%`;
      conditions.push(or(ilike(events.name, pattern), ilike(events.slug, pattern))!);
    }

    if (uploads === "enabled") {
      conditions.push(eq(events.uploadsEnabled, true));
    } else if (uploads === "disabled") {
      conditions.push(eq(events.uploadsEnabled, false));
    }

    if (protection === "yes") {
      conditions.push(eq(events.protected, true));
    } else if (protection === "no") {
      conditions.push(eq(events.protected, false));
    }

    const myEvents = await db
      .select()
      .from(events)
      .where(and(...conditions))
      .orderBy(desc(events.createdAt));

    const eventInfos = await Promise.all(
      myEvents.map(async (event) => {
        const [countRow] = await db
          .select({ count: count() })
          .from(media)
          .where(eq(media.eventId, event.id));

        const url = await getSignedReadUrl(event.coverImageKey);

        return {
          id: event.id,
          slug: event.slug,
          name: event.name,
          category: event.category,
          eventDate: event.eventDate,
          coverImageKey: event.coverImageKey,
          uploadsEnabled: event.uploadsEnabled,
          organizerId: event.organizerId,
          maxMediaCount: getMaxMediaCount(event),
          uploadsDeadline: effectiveUploadsDeadline(event).toISOString(),
          features: featureFlags(event),
          protected: event.protected,
          hasPassword: Boolean(event.protectedPasswordHash),
          createdAt: event.createdAt,
          coverImageUrl: url,
          mediaCount: countRow.count,

          primaryColor: event.primaryColor,
          backgroundVariant: event.backgroundVariant,
          template: event.template,
          povEnabled: event.povEnabled,
          povMaxPerGuest: event.povMaxPerGuest,
          povRevealAt: event.povRevealAt,
          coverLayout: event.coverLayout,
          coverOverlay: event.coverOverlay,
          photoWallCoverBackground: event.photoWallCoverBackground,
          slideshowStyle: event.slideshowStyle ?? "classic",
          description: event.description,
          hashtag: event.hashtag,
          leaderboardEnabled: event.leaderboardEnabled,
          votingEnabled: event.votingEnabled,
          votingDeadline: event.votingDeadline,
          showVoteCounts: event.showVoteCounts,
          allowSelfVoting: event.allowSelfVoting,
          hideAttribution: event.hideAttribution,
          useFrame: event.useFrame,
          frameKind: event.frameKind,
          frameKey: event.frameKey,
          frameImageUrl: await getSignedReadUrl(event.frameKey),
          allowOriginalDownload: event.allowOriginalDownload,
          guestDownloadsEnabled: event.guestDownloadsEnabled,
          requireMediaApproval: event.requireMediaApproval,
          winnerKind: event.winnerKind,
          winnerDisplayName: event.winnerDisplayName,
          winnerAnnouncedAt: event.winnerAnnouncedAt,
          winnerMediaId: event.winnerMediaId,

          plan: event.plan,
          paymentStatus: event.paymentStatus,
          paidAt: event.paidAt,
        };
      })
    );

    return c.json(eventInfos);
  })
  .get("/:slug", jwt({ secret: JWT_SECRET, alg: "HS256" }), async (c) => {
    const { sub: organizerId } = c.get("jwtPayload") as { sub: string };
    const slug = c.req.param("slug");

    const [event] = await db.select().from(events).where(eq(events.slug, slug));
    if (!event || event.organizerId !== organizerId) {
      return c.json({ error: "Event not found" }, 404);
    }

    const coverImageUrl = await getSignedReadUrl(event.coverImageKey);
    return c.json({
      slug: event.slug,
      name: event.name,
      slideshowStyle: event.slideshowStyle ?? "classic",
      coverImageUrl,
      photoWallCoverBackground: event.photoWallCoverBackground,
      features: featureFlags(event),
    });
  })
  .post(
    "/:slug/cover-url",
    jwt({ secret: JWT_SECRET, alg: "HS256" }),
    zValidator("json", coverUploadSchema),
    async (c) => {
      const { sub: organizerId } = c.get("jwtPayload") as { sub: string };
      const slug = c.req.param("slug");
      const { contentType, fileSize } = c.req.valid("json");

      const [event] = await db.select().from(events).where(eq(events.slug, slug));
      if (!event || event.organizerId !== organizerId) {
        return c.json({ error: "Event not found" }, 404);
      }

      if (!canUseFeature(event, "customization")) {
        return c.json({ error: PLAN_FEATURE_ERRORS.customization }, 403);
      }

      const key = `events/${event.id}/cover-${Date.now()}`;
      const command = new PutObjectCommand({
        Bucket: R2_BUCKET,
        Key: key,
        ContentType: contentType,
        ContentLength: fileSize,
      });
      const uploadUrl = await getSignedUploadUrl(command);

      return c.json({ uploadUrl, key });
    }
  )
  .post(
    "/:slug/frame-url",
    jwt({ secret: JWT_SECRET, alg: "HS256" }),
    zValidator("json", frameUploadSchema),
    async (c) => {
      const { sub: organizerId } = c.get("jwtPayload") as { sub: string };
      const slug = c.req.param("slug");
      const { contentType, fileSize } = c.req.valid("json");

      const [event] = await db.select().from(events).where(eq(events.slug, slug));
      if (!event || event.organizerId !== organizerId) {
        return c.json({ error: "Event not found" }, 404);
      }

      const key = `events/${event.id}/frame-${Date.now()}.png`;
      const uploadUrl = await getSignedUploadUrl(
        new PutObjectCommand({
          Bucket: R2_BUCKET,
          Key: key,
          ContentType: contentType,
          ContentLength: fileSize,
        })
      );

      return c.json({ uploadUrl, key });
    }
  )
  .patch(
    "/:slug",
    jwt({ secret: JWT_SECRET, alg: "HS256" }),
    zValidator("json", updateEventSchema),
    async (c) => {
      const { sub: organizerId } = c.get("jwtPayload") as { sub: string };
      const slug = c.req.param("slug");
      const updates = c.req.valid("json");

      const [event] = await db.select().from(events).where(eq(events.slug, slug));
      if (!event || event.organizerId !== organizerId) {
        return c.json({ error: "Event not found" }, 404);
      }

      const patch: Record<string, unknown> = {};

      if (updates.name) {
        patch.name = updates.name;
      }
      if (updates.category) {
        patch.category = updates.category;
      }
      if (updates.eventDate) {
        patch.eventDate = new Date(updates.eventDate);
      }
      if (updates.coverImageKey !== undefined) {
        if (!canUseFeature(event, "customization")) {
          return c.json({ error: PLAN_FEATURE_ERRORS.customization }, 403);
        }

        if (updates.coverImageKey === null) {
          if (event.coverImageKey) {
            await r2.send(
              new DeleteObjectCommand({
                Bucket: R2_BUCKET,
                Key: event.coverImageKey,
              })
            );
          }
          patch.coverImageKey = null;
          if (event.photoWallCoverBackground) {
            patch.photoWallCoverBackground = false;
          }
        } else {
          if (event.coverImageKey && event.coverImageKey !== updates.coverImageKey) {
            await r2.send(
              new DeleteObjectCommand({
                Bucket: R2_BUCKET,
                Key: event.coverImageKey,
              })
            );
          }
          patch.coverImageKey = updates.coverImageKey;
        }
      }

      if (typeof updates.photoWallCoverBackground === "boolean") {
        if (!canUseFeature(event, "photoWall")) {
          return c.json({ error: PLAN_FEATURE_ERRORS.photoWall }, 403);
        }
        const coverKeyAfterPatch =
          updates.coverImageKey !== undefined ? updates.coverImageKey : event.coverImageKey;
        if (updates.photoWallCoverBackground && !coverKeyAfterPatch) {
          return c.json(
            { error: "Upload a cover photo before using it as the photo wall background." },
            400
          );
        }
        patch.photoWallCoverBackground = updates.photoWallCoverBackground;
      }
      if (updates.protected !== undefined) {
        patch.protected = updates.protected;
        if (!updates.protected) {
          patch.protectedPasswordHash = null;
        }
      }
      if (updates.password) {
        patch.protected = true;
        patch.protectedPasswordHash = hashPassword(updates.password);
      }

      if (updates.protected && !canUseFeature(event, "passwordProtection")) {
        return c.json({ error: PLAN_FEATURE_ERRORS.passwordProtection }, 403);
      }

      if (updates.password && !canUseFeature(event, "passwordProtection")) {
        return c.json({ error: PLAN_FEATURE_ERRORS.passwordProtection }, 403);
      }

      if (
        wantsCustomization(updates) &&
        !canUseFeature(event, "customization")
      ) {
        return c.json({ error: PLAN_FEATURE_ERRORS.customization }, 403);
      }

      const updateThemeProblem = await themeProblem(updates.template);
      if (updateThemeProblem) {
        return c.json({ error: updateThemeProblem }, 400);
      }

      if (
        updates.povEnabled === true &&
        !canUseFeature(event, "pov")
      ) {
        return c.json({ error: PLAN_FEATURE_ERRORS.pov }, 403);
      }

      if (updates.povRevealAt && !canUseFeature(event, "revealDate")) {
        return c.json({ error: PLAN_FEATURE_ERRORS.revealDate }, 403);
      }

      if (updates.protected && !updates.password && !event.protectedPasswordHash) {
        return c.json(
          { error: "Password is required when gallery protection is enabled" },
          400
        );
      }

      // Theme updates
      if (updates.primaryColor) {
        patch.primaryColor = updates.primaryColor;
      }
      if (updates.backgroundVariant) {
        patch.backgroundVariant = updates.backgroundVariant;
      }
      if (updates.template) {
        patch.template = updates.template;
      }

      // POV updates
      if (typeof updates.povEnabled === "boolean") {
        patch.povEnabled = updates.povEnabled;
      }
      if (typeof updates.povMaxPerGuest === "number") {
        patch.povMaxPerGuest = updates.povMaxPerGuest;
      }
      if (updates.povRevealAt) {
        patch.povRevealAt = new Date(updates.povRevealAt);
      }

      if (updates.coverLayout) {
        patch.coverLayout = updates.coverLayout;
      }
      if (updates.coverOverlay) {
        patch.coverOverlay = updates.coverOverlay;
      }
      if (updates.slideshowStyle) {
        if (!canUseFeature(event, "photoWall")) {
          return c.json({ error: PLAN_FEATURE_ERRORS.photoWall }, 403);
        }
        patch.slideshowStyle = updates.slideshowStyle;
      }

      if (typeof updates.uploadsEnabled === "boolean") {
        patch.uploadsEnabled = updates.uploadsEnabled;
      }
      if (typeof updates.guestDownloadsEnabled === "boolean") {
        patch.guestDownloadsEnabled = updates.guestDownloadsEnabled;
      }
      if (typeof updates.requireMediaApproval === "boolean") {
        if (updates.requireMediaApproval && !canUseFeature(event, "moderation")) {
          return c.json({ error: PLAN_FEATURE_ERRORS.moderation }, 403);
        }
        patch.requireMediaApproval = updates.requireMediaApproval;
      }
      if (updates.uploadsDeadline) {
        patch.uploadsDeadline = clampUploadsDeadline(
          {
            createdAt: event.createdAt,
            eventDate: updates.eventDate ? new Date(updates.eventDate) : event.eventDate,
            plan: event.plan,
            paymentStatus: event.paymentStatus,
          },
          new Date(updates.uploadsDeadline)
        );
      }
      if (updates.description !== undefined) patch.description = updates.description;
      if (updates.hashtag !== undefined) patch.hashtag = updates.hashtag || null;
      if (typeof updates.leaderboardEnabled === "boolean") {
        patch.leaderboardEnabled = updates.leaderboardEnabled;
      }
      if (typeof updates.votingEnabled === "boolean") {
        patch.votingEnabled = updates.votingEnabled;
      }
      if (updates.votingDeadline === null) {
        patch.votingDeadline = null;
      } else if (updates.votingDeadline) {
        patch.votingDeadline = new Date(updates.votingDeadline);
      }
      if (typeof updates.showVoteCounts === "boolean") {
        patch.showVoteCounts = updates.showVoteCounts;
      }
      if (typeof updates.allowSelfVoting === "boolean") {
        patch.allowSelfVoting = updates.allowSelfVoting;
      }
      if (typeof updates.hideAttribution === "boolean") {
        if (
          updates.hideAttribution &&
          !(event.plan === "pro" && event.paymentStatus === "paid")
        ) {
          return c.json(
            { error: "Removing Snap2Snap attribution requires a paid Pro plan" },
            403
          );
        }
        patch.hideAttribution = updates.hideAttribution;
      }
      if (typeof updates.useFrame === "boolean") patch.useFrame = updates.useFrame;
      if (updates.frameKind) patch.frameKind = updates.frameKind;
      if (updates.frameKey !== undefined) patch.frameKey = updates.frameKey;
      if (typeof updates.allowOriginalDownload === "boolean") {
        patch.allowOriginalDownload = updates.allowOriginalDownload;
      }
      const nextUseFrame = typeof updates.useFrame === "boolean" ? updates.useFrame : event.useFrame;
      const nextKind = updates.frameKind ?? event.frameKind;
      const nextKey = updates.frameKey !== undefined ? updates.frameKey : event.frameKey;
      if (nextUseFrame && nextKind === "custom" && !nextKey) {
        return c.json({ error: "Upload a PNG frame before turning on a custom frame" }, 400);
      }

      if (Object.keys(patch).length === 0) {
        const { protectedPasswordHash, ...safeEvent } = event;
        const coverImageUrl = await getSignedReadUrl(event.coverImageKey);
        return c.json({
          ...safeEvent,
          hasPassword: Boolean(protectedPasswordHash),
          coverImageUrl,
          maxMediaCount: getMaxMediaCount(event),
          uploadsDeadline: effectiveUploadsDeadline(event).toISOString(),
          features: featureFlags(event),
        });
      }

      const [updated] = await db
        .update(events)
        .set(patch)
        .where(eq(events.id, event.id))
        .returning();

      const { protectedPasswordHash, ...safeEvent } = updated;
      const coverImageUrl = await getSignedReadUrl(updated.coverImageKey);
      return c.json({
        ...safeEvent,
        hasPassword: Boolean(protectedPasswordHash),
        coverImageUrl,
        maxMediaCount: getMaxMediaCount(updated),
        uploadsDeadline: effectiveUploadsDeadline(updated).toISOString(),
        features: featureFlags(updated),
      });
    }
  )
  .delete("/:slug", jwt({ secret: JWT_SECRET, alg: "HS256" }), async (c) => {
    const { sub: organizerId } = c.get("jwtPayload") as { sub: string };
    const slug = c.req.param("slug");

    const [event] = await db.select().from(events).where(eq(events.slug, slug));
    if (!event || event.organizerId !== organizerId) {
      return c.json({ error: "Event not found" }, 404);
    }

    if (event.eventDate && event.eventDate < new Date()) {
      return c.json({ error: "Cannot delete event that has already happened" }, 400);
    }

    const [mediaCountRow] = await db
      .select({ count: count() })
      .from(media)
      .where(eq(media.eventId, event.id));

    if (mediaCountRow.count > 0) {
      return c.json({ error: "Cannot delete event with uploaded media" }, 400);
    }

    if (event.coverImageKey) {
      await r2.send(
        new DeleteObjectCommand({
          Bucket: R2_BUCKET,
          Key: event.coverImageKey,
        })
      );
    }

    await db.delete(events).where(eq(events.id, event.id));

    return c.json({ ok: true });
  })
  .get(
    "/:slug/media/:mediaId/download",
    jwt({ secret: JWT_SECRET, alg: "HS256" }),
    async (c) => {
      const { sub: organizerId } = c.get("jwtPayload") as { sub: string };
      const slug = c.req.param("slug");
      const mediaId = c.req.param("mediaId");

      const [event] = await db.select().from(events).where(eq(events.slug, slug));
      if (!event || event.organizerId !== organizerId) {
        return c.json({ error: "Event not found" }, 404);
      }

      const [item] = await db
        .select()
        .from(media)
        .where(and(eq(media.id, mediaId), eq(media.eventId, event.id)));

      if (!item) {
        return c.json({ error: "Media not found" }, 404);
      }

      const object = await r2.send(
        new GetObjectCommand({
          Bucket: R2_BUCKET,
          Key: item.storageKey,
        })
      );

      if (!object.Body) {
        return c.json({ error: "File not found" }, 404);
      }

      const bytes = await object.Body.transformToByteArray();
      const ext =
        (item.mimeType ?? "application/octet-stream").split("/")[1] || "bin";
      const baseName =
        item.guestName?.replace(/\s+/g, "_") ||
        item.caption?.slice(0, 20).replace(/\s+/g, "_") ||
        item.id;
      const filename = `${baseName}.${ext}`;

      return c.body(Buffer.from(bytes), 200, {
        "Content-Type": item.mimeType,
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(bytes.byteLength),
      });
    }
  )
  .get("/:slug/media/latest", jwt({ secret: JWT_SECRET, alg: "HS256" }), async (c) => {
    const { sub: organizerId } = c.get("jwtPayload") as { sub: string };
    const slug = c.req.param("slug");
    const afterRaw = c.req.query("after");
    const after = afterRaw ? new Date(afterRaw) : null;
    const validAfter = after && !Number.isNaN(after.getTime()) ? after : null;

    const [event] = await db.select().from(events).where(eq(events.slug, slug));
    if (!event || event.organizerId !== organizerId) {
      return c.json({ error: "Event not found" }, 404);
    }

    const rows = await db
      .select()
      .from(media)
      .where(
        validAfter
          ? and(eq(media.eventId, event.id), gt(media.createdAt, validAfter))
          : eq(media.eventId, event.id)
      )
      .orderBy(desc(media.createdAt))
      .limit(30);

    const items = await Promise.all(
      rows.map((m) => {
        schedulePhotoVariantsIfNeeded(c, m);
        return presentGalleryMedia(m, {
          status: m.status,
          likesCount: m.likesCount ?? 0,
        });
      })
    );

    return c.json(items);
  })
  .get("/:slug/media", jwt({ secret: JWT_SECRET, alg: "HS256" }), async (c) => {
    const { sub: organizerId } = c.get("jwtPayload") as { sub: string };
    const slug = c.req.param("slug");

    const [event] = await db.select().from(events).where(eq(events.slug, slug));
    if (!event || event.organizerId !== organizerId) {
      return c.json({ error: "Event not found" }, 404);
    }

    const rows = await db
      .select()
      .from(media)
      .where(eq(media.eventId, event.id))
      .orderBy(media.createdAt);

    const items = await Promise.all(
      rows.map((m) => {
        schedulePhotoVariantsIfNeeded(c, m);
        return presentGalleryMedia(m, {
          status: m.status,
          likesCount: m.likesCount ?? 0,
        });
      })
    );

    return c.json(items);
  })
  .post(
    "/:slug/media/delete",
    jwt({ secret: JWT_SECRET, alg: "HS256" }),
    zValidator("json", deleteEventMediaSchema),
    async (c) => {
      const { sub: organizerId } = c.get("jwtPayload") as { sub: string };
      const slug = c.req.param("slug");
      const { ids } = c.req.valid("json");

      const [event] = await db.select().from(events).where(eq(events.slug, slug));
      if (!event || event.organizerId !== organizerId) {
        return c.json({ error: "Event not found" }, 404);
      }
      if (!canUseFeature(event, "deleteAll")) {
        return c.json({ error: PLAN_FEATURE_ERRORS.deleteAll }, 403);
      }

      const rows = await db
        .select()
        .from(media)
        .where(and(eq(media.eventId, event.id), inArray(media.id, ids)));
      const found = new Set(rows.map((row) => row.id));
      const deleted: string[] = [];
      const failed: string[] = [];
      for (const id of ids) {
        if (!found.has(id)) failed.push(id);
      }

      for (const item of rows) {
        try {
          await deleteMediaObjects(item);
          await db.delete(media).where(and(eq(media.id, item.id), eq(media.eventId, event.id)));
          deleted.push(item.id);
        } catch {
          failed.push(item.id);
        }
      }

      return c.json({ deleted, failed });
    }
  )
  .post(
    "/:slug/media/purge-storage",
    jwt({ secret: JWT_SECRET, alg: "HS256" }),
    async (c) => {
      const { sub: organizerId } = c.get("jwtPayload") as { sub: string };
      const slug = c.req.param("slug");

      const [event] = await db.select().from(events).where(eq(events.slug, slug));
      if (!event || event.organizerId !== organizerId) {
        return c.json({ error: "Event not found" }, 404);
      }
      if (!canUseFeature(event, "deleteAll")) {
        return c.json({ error: PLAN_FEATURE_ERRORS.deleteAll }, 403);
      }

      const { deleted } = await purgeR2Prefix(mediaKeyPrefix(event.id));
      return c.json({ deleted });
    }
  )
  .delete(
    "/:slug/media/:id",
    jwt({ secret: JWT_SECRET, alg: "HS256" }),
    async (c) => {
      const { sub: organizerId } = c.get("jwtPayload") as { sub: string };
      const slug = c.req.param("slug");
      const id = c.req.param("id");

      const [event] = await db.select().from(events).where(eq(events.slug, slug));
      if (!event || event.organizerId !== organizerId) {
        return c.json({ error: "Event not found" }, 404);
      }

      const [item] = await db
        .select()
        .from(media)
        .where(and(eq(media.id, id), eq(media.eventId, event.id)));

      if (!item) {
        return c.json({ error: "Media not found" }, 404);
      }

      try {
        await deleteMediaObjects(item);
      } catch {
        return c.json({ error: "Failed to delete file from storage" }, 500);
      }

      await db.delete(media).where(eq(media.id, id));

      return c.json({ ok: true });
    }
  )
  // Moderation list
  .get(
    "/:slug/media-moderation",
    jwt({ secret: JWT_SECRET, alg: "HS256" }),
    async (c) => {
      const { sub: organizerId } = c.get("jwtPayload") as { sub: string };
      const slug = c.req.param("slug");
      const statusFilter = c.req.query("status") ?? "pending";

      const [event] = await db.select().from(events).where(eq(events.slug, slug));
      if (!event || event.organizerId !== organizerId) {
        return c.json({ error: "Event not found" }, 404);
      }

      const rows = await db
        .select()
        .from(media)
        .where(and(eq(media.eventId, event.id), eq(media.status, statusFilter)))
        .orderBy(desc(media.createdAt));

      const items = await Promise.all(
        rows.map((m) => {
          schedulePhotoVariantsIfNeeded(c, m);
          return presentGalleryMedia(m, { status: m.status });
        })
      );

      return c.json(items);
    }
  )
  .post(
    "/:slug/media/:id/approve",
    jwt({ secret: JWT_SECRET, alg: "HS256" }),
    async (c) => {
      const { sub: organizerId } = c.get("jwtPayload") as { sub: string };
      const slug = c.req.param("slug");
      const id = c.req.param("id");

      const [event] = await db.select().from(events).where(eq(events.slug, slug));
      if (!event || event.organizerId !== organizerId) {
        return c.json({ error: "Event not found" }, 404);
      }

      if (!canUseFeature(event, "moderation")) {
        return c.json({ error: PLAN_FEATURE_ERRORS.moderation }, 403);
      }

      const [item] = await db
        .select()
        .from(media)
        .where(and(eq(media.id, id), eq(media.eventId, event.id)));

      if (!item) {
        return c.json({ error: "Media not found" }, 404);
      }

      const [updated] = await db
        .update(media)
        .set({ status: "approved" })
        .where(eq(media.id, id))
        .returning();

      return c.json({ ok: true, status: updated.status });
    }
  )
  .post(
    "/:slug/media/:id/reject",
    jwt({ secret: JWT_SECRET, alg: "HS256" }),
    async (c) => {
      const { sub: organizerId } = c.get("jwtPayload") as { sub: string };
      const slug = c.req.param("slug");
      const id = c.req.param("id");

      const [event] = await db.select().from(events).where(eq(events.slug, slug));
      if (!event || event.organizerId !== organizerId) {
        return c.json({ error: "Event not found" }, 404);
      }

      if (!canUseFeature(event, "moderation")) {
        return c.json({ error: PLAN_FEATURE_ERRORS.moderation }, 403);
      }

      const [item] = await db
        .select()
        .from(media)
        .where(and(eq(media.id, id), eq(media.eventId, event.id)));

      if (!item) {
        return c.json({ error: "Media not found" }, 404);
      }

      const [updated] = await db
        .update(media)
        .set({ status: "rejected" })
        .where(eq(media.id, id))
        .returning();

      return c.json({ ok: true, status: updated.status });
    }
  );

async function objectMatchesDeclaredType(key: string, contentType: string) {
  try {
    const object = await r2.send(
      new GetObjectCommand({
        Bucket: R2_BUCKET,
        Key: key,
        Range: "bytes=0-31",
      })
    );
    if (!object.Body) return false;
    const bytes = new Uint8Array(await object.Body.transformToByteArray());
    return contentMatchesDeclared(bytes, contentType);
  } catch {
    return false;
  }
}

async function applyVote(c: Context, action: "like" | "unlike", bodyGuestId?: string) {
  const slug = c.req.param("slug") ?? "";
  const id = c.req.param("id") ?? "";

  const [event] = await db.select().from(events).where(eq(events.slug, slug));
  if (!event) return c.json({ error: "Event not found" }, 404);

  if (!(await hasGalleryAccess(c, event))) {
    return c.json({ error: "Gallery is protected" }, 403);
  }

  const likeLimit = await consumeSharedRateLimit(
    `like:${clientIp(c)}`,
    RATE_LIMIT_POLICY.likePerIpPerMinute
  );
  if (!likeLimit.allowed) {
    c.header("Retry-After", String(likeLimit.retryAfterSeconds));
    return c.json({ error: "Too many like requests. Please wait a moment and try again." }, 429);
  }

  const cookieGuest = guestWriteAllowed(c)
    ? await readGuestSession(c, event.id, event.slug)
    : null;
  const guestId = cookieGuest ?? bodyGuestId;
  if (!guestId) return c.json({ error: "Guest identity is required" }, 400);

  const [item] = await db.select().from(media).where(eq(media.id, id));
  if (!item || item.eventId !== event.id) {
    if (item) {
      recordSystemLog({
        level: "warn",
        category: "cross_event_access",
        message: "Rejected a vote for media that belongs to another event",
        clientIp: clientIp(c),
        eventSlug: slug,
      });
    }
    return c.json({ error: "Media not found" }, 404);
  }

  const decision = evaluateVote({
    event: {
      votingEnabled: event.votingEnabled,
      leaderboardEnabled: event.leaderboardEnabled,
      votingDeadline: event.votingDeadline,
      allowSelfVoting: event.allowSelfVoting,
      planAllowsLikes: canUseFeature(event, "guestLikes"),
    },
    media: { eventId: item.eventId, status: item.status, guestId: item.guestId },
    voterGuestId: guestId,
    eventId: event.id,
    now: new Date(),
  });
  if (!decision.ok) {
    if (decision.code === "self_vote") {
      recordSystemLog({
        level: "warn",
        category: "suspicious_vote",
        message: "Rejected a self-vote",
        clientIp: clientIp(c),
        eventSlug: slug,
      });
    }
    return c.json({ error: decision.error }, decision.status);
  }

  const result =
    action === "like" ? await insertLike(item.id, guestId) : await deleteLike(item.id, guestId);
  if (("created" in result && result.created) || ("removed" in result && result.removed)) {
    invalidateTtlCache(`lb:${event.id}`);
  }

  const visible = voteCountsVisible(event) || !competitionModeEnabled(event);
  return c.json({
    likesCount: visible ? result.likesCount : null,
    liked: result.liked,
  });
}

export const publicEventRoutes = new Hono()
  .use("*", loadPlanCatalog)
  .get("/:slug", async (c) => {
    const { slug } = c.req.param();
    const [event] = await db.select().from(events).where(eq(events.slug, slug));
    if (!event) {
      return c.json({ error: "Event not found" }, 404);
    }

    const url = await getSignedReadUrl(event.coverImageKey);
    const uploadsOpen = guestUploadsOpen(event);
    const theme = await resolveEventTheme(event);

    return c.json({
      slug: event.slug,
      name: event.name,
      eventDate: event.eventDate,
      coverImageUrl: url,
      uploadsEnabled: uploadsOpen,
      uploadsDeadline: effectiveUploadsDeadline(event).toISOString(),
      uploadsClosedByDeadline: event.uploadsEnabled && !uploadsOpen,
      guestDownloadsEnabled: event.guestDownloadsEnabled,
      useFrame: event.useFrame,
      frameKind: event.frameKind,
      allowOriginalDownload: event.allowOriginalDownload,
      protected: event.protected,
      primaryColor: event.primaryColor,
      backgroundVariant: event.backgroundVariant,
      template: theme.id,
      theme,
      themeImages: await themeImageUrls(theme),
      povEnabled: canUseFeature(event, "pov") && event.povEnabled,
      povMaxPerGuest: event.povMaxPerGuest,
      povRevealAt: event.povRevealAt,
      coverLayout: event.coverLayout,
      coverOverlay: event.coverOverlay,
      slideshowStyle:
        event.slideshowStyle === "rain" || event.slideshowStyle === "mosaic"
          ? "deck"
          : (event.slideshowStyle ?? "classic"),
      uploadWindowMonths: getUploadWindowMonths(event),
      photoWallEnabled: canUseFeature(event, "photoWall"),
      moderationEnabled: canUseFeature(event, "moderation"),
      requireMediaApproval:
        Boolean(event.requireMediaApproval) && canUseFeature(event, "moderation"),
      likesEnabled: canUseFeature(event, "guestLikes"),
      description: event.description,
      hashtag: event.hashtag,
      leaderboardEnabled: event.leaderboardEnabled,
      votingEnabled: event.votingEnabled,
      votingDeadline: event.votingDeadline,
      showVoteCounts: voteCountsVisible(event),
      allowSelfVoting: event.allowSelfVoting,
      attribution: showSnapAttribution(event),
      shareable: true,
      winner:
        event.winnerAnnouncedAt && event.winnerKind
          ? {
              kind: event.winnerKind,
              displayName: event.winnerDisplayName || "Guest",
              announcedAt: event.winnerAnnouncedAt,
              mediaId: event.winnerKind === "photo" ? event.winnerMediaId : null,
            }
          : null,
    });
  })
  .post("/:slug/media", zValidator("json", createMediaSchema), async (c) => {
    const slug = c.req.param("slug");
    const { key, contentType, fileSize, uploadToken, guestName, guestId, caption } =
      c.req.valid("json");

    const [event] = await db.select().from(events).where(eq(events.slug, slug));
    if (!event || !event.uploadsEnabled) {
      return c.json({ error: "Event not found or uploads disabled" }, 404);
    }

    if (!(await hasGalleryAccess(c, event))) {
      return c.json({ error: "Gallery is protected" }, 403);
    }

    if (!guestUploadsOpen(event)) {
      return c.json({ error: "Uploads are closed for this event" }, 400);
    }

    const grantOk = await verifyUploadGrant(
      uploadToken,
      event,
      { key, contentType, fileSize },
      JWT_SECRET
    );
    if (!grantOk) {
      return c.json({ error: "Upload authorization is invalid or expired" }, 403);
    }

    const uploadLimit = await consumeSharedRateLimit(
      `upload:${slug}`,
      RATE_LIMIT_POLICY.uploadPerEventPerMinute
    );
    if (!uploadLimit.allowed) {
      c.header("Retry-After", String(uploadLimit.retryAfterSeconds));
      return c.json({ error: "Too many upload requests. Please wait a moment and try again." }, 429);
    }

    const matches = await objectMatchesDeclaredType(key, contentType);
    if (!matches) {
      await r2
        .send(new DeleteObjectCommand({ Bucket: R2_BUCKET, Key: key }))
        .catch(() => undefined);
      recordSystemLog({
        level: "warn",
        category: "upload_abuse",
        message: "Rejected an upload whose file content did not match the declared type",
        clientIp: clientIp(c),
        eventSlug: slug,
      });
      return c.json({ error: "Uploaded file content does not match its type" }, 400);
    }

    let record;
    try {
      record = await insertGuestMedia({
        event,
        key,
        contentType,
        fileSize,
        guestName,
        guestId,
        caption,
      });
    } catch (error) {
      if (error instanceof GuestUploadRejectedError) {
        return c.json({ error: error.message }, error.status);
      }
      throw error;
    }

    if (record.type === "photo" && isPhotoMime(contentType)) {
      schedulePhotoVariantsIfNeeded(c, record);
    }

    if (record.type === "photo" && isPhotoMime(contentType) && event.useFrame) {
      scheduleBackground(
        c,
        ensureFramedPhoto({
          mediaId: record.id,
          storageKey: key,
          previewKey: null,
          framedKey: null,
          fileSize,
          guestName: guestName ?? null,
          frameKind: event.frameKind,
          frameKey: event.frameKey,
        })
      );
    }

    return c.json(record, 201);
  })
  .get("/:slug/my-media", zValidator("query", guestMediaQuerySchema), async (c) => {
    const slug = c.req.param("slug");
    const { guestId } = c.req.valid("query");

    const [event] = await db.select().from(events).where(eq(events.slug, slug));
    if (!event) return c.json({ error: "Event not found" }, 404);

    const items = await db
      .select()
      .from(media)
      .where(and(eq(media.eventId, event.id), eq(media.guestId, guestId)))
      .orderBy(desc(media.createdAt));

    const showLikes = voteCountsVisible(event) || !competitionModeEnabled(event);
    const withUrls = await Promise.all(
      items.map(async (m) => {
        schedulePhotoVariantsIfNeeded(c, m);
        const presented = await presentGuestMedia(m, { allowDownload: event.guestDownloadsEnabled });
        return { ...presented, likesCount: showLikes ? (m.likesCount ?? 0) : null };
      })
    );

    return c.json({ items: withUrls });
  })
  // A guest removes one of their own uploads. Ownership comes from the
  // guest session cookie, never from a guest id in the request.
  .delete("/:slug/my-media/:id", async (c) => {
    if (!guestWriteAllowed(c)) return c.json({ error: "Request was rejected" }, 403);
    const slug = c.req.param("slug");
    const id = c.req.param("id");

    const [event] = await db.select().from(events).where(eq(events.slug, slug));
    if (!event) return c.json({ error: "Event not found" }, 404);

    const guestId = await readGuestSession(c, event.id, event.slug);
    if (!guestId) return c.json({ error: "Your guest session has expired. Reload the page and try again." }, 401);

    const [item] = await db
      .select()
      .from(media)
      .where(and(eq(media.id, id), eq(media.eventId, event.id)));
    if (!item || item.guestId !== guestId) {
      return c.json({ error: "Media not found" }, 404);
    }

    try {
      await deleteMediaObjects(item);
    } catch {
      return c.json({ error: "Failed to delete file from storage" }, 500);
    }
    await db.delete(media).where(eq(media.id, item.id));
    return c.json({ ok: true });
  })
  .get("/:slug/media", async (c) => {
    const slug = c.req.param("slug");
    const requestedLimit = Number(c.req.query("limit") ?? "30");
    const limit = Number.isFinite(requestedLimit)
      ? Math.min(60, Math.max(1, Math.floor(requestedLimit)))
      : 30;
    const cursor = c.req.query("cursor");
    const guestId = c.req.query("guestId");
    const filter = c.req.query("filter") ?? "all";
    const typeFilter = filter === "photos" ? "photo" : filter === "videos" ? "video" : null;
    const sortByLikes = filter === "liked";

    const [event] = await db.select().from(events).where(eq(events.slug, slug));
    if (!event) return c.json({ error: "Event not found" }, 404);

    if (!(await hasGalleryAccess(c, event))) {
      return c.json({ error: "Gallery is protected" }, 403);
    }

    const now = new Date();
    const revealAt = event.povRevealAt;

    const baseConditions: SQLWrapper[] = [
      eq(media.eventId, event.id),
      eq(media.status, "approved"),
    ];
    if (typeFilter) {
      baseConditions.push(eq(media.type, typeFilter));
    }

    const [totalRow] = await db
      .select({ count: count() })
      .from(media)
      .where(and(...baseConditions));
    const totalCount = totalRow?.count ?? 0;

    if (event.povEnabled && revealAt && now < revealAt) {
      return c.json({
        items: [],
        nextCursor: null,
        revealAt: revealAt.toISOString(),
        totalCount,
      });
    }

    const conditions: SQLWrapper[] = [...baseConditions];

    if (cursor) {
      if (sortByLikes) {
        const sep = cursor.indexOf("|");
        const likes = Number(cursor.slice(0, sep));
        const createdAt = new Date(cursor.slice(sep + 1));
        if (sep > 0 && Number.isFinite(likes) && !Number.isNaN(createdAt.getTime())) {
          const likesCursor = or(
            lt(media.likesCount, likes),
            and(eq(media.likesCount, likes), lt(media.createdAt, createdAt))
          );
          if (likesCursor) conditions.push(likesCursor);
        }
      } else {
        const createdAt = new Date(cursor);
        if (!Number.isNaN(createdAt.getTime())) {
          conditions.push(lt(media.createdAt, createdAt));
        }
      }
    }

    const whereClause = and(...conditions);

    const items = await db
      .select()
      .from(media)
      .where(whereClause)
      .orderBy(
        ...(sortByLikes
          ? [desc(media.likesCount), desc(media.createdAt)]
          : [desc(media.createdAt)])
      )
      .limit(limit);

    let likedIds = new Set<string>();
    if (guestId && items.length > 0) {
      const likes = await db
        .select({ mediaId: mediaLikes.mediaId })
        .from(mediaLikes)
        .where(
          and(
            eq(mediaLikes.guestId, guestId),
            inArray(
              mediaLikes.mediaId,
              items.map((item) => item.id)
            )
          )
        );

      likedIds = new Set(likes.map((like) => like.mediaId));
    }

    const withUrls = await Promise.all(
      items.map(async (m) => {
        schedulePhotoVariantsIfNeeded(c, m);
        const presented = await presentGalleryMedia(m, {
          likesCount: voteCountsVisible(event) ? (m.likesCount ?? 0) : null,
          liked: guestId ? likedIds.has(m.id) : false,
        });
        if (event.useFrame && m.type === "photo") {
          const expected = framedObjectKey(m.storageKey, frameStamp(event.frameKind, event.frameKey));
          if (m.framedKey === expected) {
            const framedUrl = await getSignedReadUrl(m.framedKey);
            if (framedUrl) {
              presented.url = framedUrl;
              presented.previewUrl = framedUrl;
            }
          } else {
            scheduleBackground(
              c,
              ensureFramedPhoto({
                mediaId: m.id,
                storageKey: m.storageKey,
                previewKey: m.previewKey,
                framedKey: m.framedKey,
                fileSize: m.fileSize,
                guestName: m.guestName,
                frameKind: event.frameKind,
                frameKey: event.frameKey,
              })
            );
          }
        }
        if (event.guestDownloadsEnabled || presented.type === "video") {
          return presented;
        }
        return { ...presented, url: presented.previewUrl };
      })
    );

    const last = items[items.length - 1];
    const nextCursor =
      items.length === limit && last?.createdAt
        ? sortByLikes
          ? `${last.likesCount ?? 0}|${last.createdAt.toISOString()}`
          : last.createdAt.toISOString()
        : null;

    return c.json({ items: withUrls, nextCursor, totalCount });
  })
  .get("/:slug/frame-preview", async (c) => {
    const slug = c.req.param("slug");
    const [event] = await db.select().from(events).where(eq(events.slug, slug));
    if (!event || !event.useFrame) return c.json({ error: "Frame not found" }, 404);
    const png = await framePreviewPng({
      frameKind: event.frameKind,
      frameKey: event.frameKey,
      guestName: (c.req.query("name") || "Guest").slice(0, 40),
    });
    if (!png) return c.json({ error: "Frame not found" }, 404);
    return c.body(Uint8Array.from(png), 200, {
      "Content-Type": "image/png",
      "Cache-Control": "private, max-age=60",
    });
  })
  .get("/:slug/media/:id/framed", async (c) => {
    const slug = c.req.param("slug");
    const id = c.req.param("id");
    const [event] = await db.select().from(events).where(eq(events.slug, slug));
    if (!event) return c.json({ error: "Event not found" }, 404);
    if (!event.useFrame) return c.json({ error: "This event is not using a photo frame" }, 400);
    if (!event.guestDownloadsEnabled) {
      return c.json({ error: "Downloads are turned off for this event" }, 403);
    }
    if (!(await hasGalleryAccess(c, event))) {
      return c.json({ error: "Gallery is protected" }, 403);
    }
    const [item] = await db
      .select()
      .from(media)
      .where(and(eq(media.id, id), eq(media.eventId, event.id), eq(media.status, "approved")));
    if (!item || item.type !== "photo") return c.json({ error: "Media not found" }, 404);

    const framedKey = await ensureFramedPhoto({
      mediaId: item.id,
      storageKey: item.storageKey,
      previewKey: item.previewKey,
      framedKey: item.framedKey,
      fileSize: item.fileSize,
      guestName: item.guestName,
      frameKind: event.frameKind,
      frameKey: event.frameKey,
    });
    if (!framedKey) return c.json({ status: "pending" }, 202);
    return c.json({ status: "ready", url: await getSignedReadUrl(framedKey) });
  })
  .get("/:slug/media/:id/download", async (c) => {
    const slug = c.req.param("slug");
    const id = c.req.param("id");

    const [event] = await db.select().from(events).where(eq(events.slug, slug));
    if (!event) return c.json({ error: "Event not found" }, 404);

    if (!event.guestDownloadsEnabled) {
      return c.json({ error: "Downloads are turned off for this event" }, 403);
    }
    if (event.useFrame && !event.allowOriginalDownload) {
      return c.json({ error: "Original downloads are turned off for this event" }, 403);
    }

    if (!(await hasGalleryAccess(c, event))) {
      return c.json({ error: "Gallery is protected" }, 403);
    }

    const [item] = await db
      .select({ id: media.id })
      .from(media)
      .where(and(eq(media.id, id), eq(media.eventId, event.id), eq(media.status, "approved")));

    if (!item) return c.json({ error: "Media not found" }, 404);

    const token = await issueDownloadTicket(event.id, item.id);
    return c.json({ url: `/e/${slug}/media/${id}/file?ticket=${encodeURIComponent(token)}` });
  })
  .get("/:slug/media/:id/file", async (c) => {
    const slug = c.req.param("slug");
    const id = c.req.param("id");
    const ticket = c.req.query("ticket");

    if (!ticket) {
      return c.json({ error: "Download ticket is required" }, 400);
    }

    const [event] = await db.select().from(events).where(eq(events.slug, slug));
    if (!event) return c.json({ error: "Event not found" }, 404);

    if (!event.guestDownloadsEnabled) {
      return c.json({ error: "Downloads are turned off for this event" }, 403);
    }
    if (event.useFrame && !event.allowOriginalDownload) {
      return c.json({ error: "Original downloads are turned off for this event" }, 403);
    }

    const consumed = await consumeDownloadTicket({
      token: ticket,
      mediaId: id,
      eventId: event.id,
    });

    if (!consumed) {
      return c.json({ error: "This download link was already used or has expired" }, 410);
    }

    return c.redirect(consumed.url, 302);
  })
  .post("/:slug/media/:id/like", zValidator("json", likeMediaSchema), async (c) => {
    return applyVote(c, "like", c.req.valid("json").guestId);
  })
  .delete("/:slug/media/:id/like", zValidator("json", likeMediaSchema), async (c) => {
    return applyVote(c, "unlike", c.req.valid("json").guestId);
  })
  .post("/:slug/unlock", zValidator("json", unlockEventSchema), async (c) => {
    const slug = c.req.param("slug");
    const { password } = c.req.valid("json");

    const [event] = await db.select().from(events).where(eq(events.slug, slug));
    if (!event) return c.json({ error: "Event not found" }, 404);

    if (!event.protected) {
      return c.json({ ok: true, protected: false });
    }

    if (!event.protectedPasswordHash) {
      return c.json({ error: "Event is protected but no password set" }, 400);
    }

    if (!verifyPassword(password, event.protectedPasswordHash)) {
      return c.json({ error: "Invalid password" }, 401);
    }

    const galleryToken = await sign(
      {
        sub: event.id,
        slug: event.slug,
        scope: "gallery",
        exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7,
      },
      JWT_SECRET
    );

    return c.json({ ok: true, protected: true, galleryToken });
  });

export const publicMediaUploadRoutes = new Hono()
  .use("*", loadPlanCatalog)
  .post("/:slug/upload-url", zValidator("json", uploadMediaUrlSchema), async (c) => {
    const slug = c.req.param("slug");
    const { contentType, fileSize } = c.req.valid("json");

    const [event] = await db.select().from(events).where(eq(events.slug, slug));
    if (!event || !event.uploadsEnabled) {
      return c.json({ error: "Event not found or uploads disabled" }, 404);
    }

    if (!(await hasGalleryAccess(c, event))) {
      return c.json({ error: "Gallery is protected" }, 403);
    }

    if (!guestUploadsOpen(event)) {
      return c.json({ error: "Uploads are closed for this event" }, 400);
    }

    const uploadLimit = await consumeSharedRateLimit(
      `upload:${slug}`,
      RATE_LIMIT_POLICY.uploadPerEventPerMinute
    );
    if (!uploadLimit.allowed) {
      c.header("Retry-After", String(uploadLimit.retryAfterSeconds));
      return c.json({ error: "Too many upload requests. Please wait a moment and try again." }, 429);
    }

    const type = contentType.startsWith("video/") ? "video" : "photo";
    const key = `${mediaKeyPrefix(event.id)}${Date.now()}-${crypto.randomUUID()}`;

    const command = new PutObjectCommand({
      Bucket: R2_BUCKET,
      Key: key,
      ContentType: contentType,
      ContentLength: fileSize,
    });

    const uploadUrl = await getSignedUploadUrl(command);
    const uploadToken = await sign(
      {
        sub: event.id,
        slug: event.slug,
        key,
        contentType,
        fileSize,
        scope: "upload",
        exp: Math.floor(Date.now() / 1000) + 15 * 60,
      },
      JWT_SECRET
    );

    return c.json({ uploadUrl, key, type, uploadToken });
  });