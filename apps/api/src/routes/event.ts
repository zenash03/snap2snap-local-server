import { Hono, type Context } from "hono";
import { zValidator } from "@hono/zod-validator";
import { jwt, sign, verify as jwtVerify } from "hono/jwt";
import { nanoid } from "nanoid";
import { db } from "@app/shared/db";
import { media, events, mediaLikes } from "@app/shared/schema";
import {
  coverUploadSchema,
  createEventSchema,
  updateEventSchema,
  uploadMediaUrlSchema,
  createMediaSchema,
  unlockEventSchema,
  listEventsQuerySchema,
  guestMediaQuerySchema,
  likeMediaSchema,
} from "@app/shared/validators";
import { count, desc, eq, lt, and, sql, or, ilike, inArray, type SQLWrapper } from "drizzle-orm";
import { R2_BUCKET, getSignedReadUrl, getSignedUploadUrl, r2 } from "../lib/r2.js";
import { presentGalleryMedia, presentGuestMedia } from "../lib/media-present.js";
import { generatePhotoVariants, isPhotoMime } from "../lib/media-thumbnail.js";
import { deleteMediaObjects } from "../lib/media-storage.js";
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
import { hashPassword, verifyPassword } from "../lib/password.js";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import crypto from "node:crypto";
import {
  addOneMonth,
  canUseFeature,
  clampUploadsDeadline,
  effectiveUploadsDeadline,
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
      const uploadsDeadline = clampUploadsDeadline(
        createdAt,
        body.uploadsDeadline ? new Date(body.uploadsDeadline) : addOneMonth(createdAt)
      );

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
          povEnabled: event.povEnabled,
          povMaxPerGuest: event.povMaxPerGuest,
          povRevealAt: event.povRevealAt,
          coverLayout: event.coverLayout,
          coverOverlay: event.coverOverlay,
          slideshowStyle: event.slideshowStyle ?? "classic",

          plan: event.plan,
          paymentStatus: event.paymentStatus,
          paidAt: event.paidAt,
        };
      })
    );

    return c.json(eventInfos);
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
      if (updates.coverImageKey) {
        if (!canUseFeature(event, "customization")) {
          return c.json({ error: PLAN_FEATURE_ERRORS.customization }, 403);
        }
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
          event.createdAt,
          new Date(updates.uploadsDeadline)
        );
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
      rows.map((m) =>
        presentGalleryMedia(m, {
          status: m.status,
          likesCount: m.likesCount ?? 0,
        })
      )
    );

    return c.json(items);
  })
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
        rows.map((m) => presentGalleryMedia(m, { status: m.status }))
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

    return c.json({
      slug: event.slug,
      name: event.name,
      eventDate: event.eventDate,
      coverImageUrl: url,
      uploadsEnabled: uploadsOpen,
      uploadsDeadline: effectiveUploadsDeadline(event).toISOString(),
      uploadsClosedByDeadline: event.uploadsEnabled && !uploadsOpen,
      guestDownloadsEnabled: event.guestDownloadsEnabled,
      protected: event.protected,
      primaryColor: event.primaryColor,
      backgroundVariant: event.backgroundVariant,
      povEnabled: canUseFeature(event, "pov") && event.povEnabled,
      povMaxPerGuest: event.povMaxPerGuest,
      povRevealAt: event.povRevealAt,
      coverLayout: event.coverLayout,
      coverOverlay: event.coverOverlay,
      slideshowStyle: event.slideshowStyle ?? "classic",
      photoWallEnabled: canUseFeature(event, "photoWall"),
      moderationEnabled: canUseFeature(event, "moderation"),
      requireMediaApproval:
        Boolean(event.requireMediaApproval) && canUseFeature(event, "moderation"),
      likesEnabled: canUseFeature(event, "guestLikes"),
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
      scheduleBackground(
        c,
        generatePhotoVariants(key).then(async (variants) => {
          if (!variants.thumbnailKey && !variants.previewKey) return;
          await db
            .update(media)
            .set({
              thumbnailKey: variants.thumbnailKey,
              previewKey: variants.previewKey,
            })
            .where(eq(media.id, record.id));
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

    const withUrls = await Promise.all(
      items.map((m) =>
        presentGuestMedia(m, { allowDownload: event.guestDownloadsEnabled })
      )
    );

    return c.json({ items: withUrls });
  })
  .get("/:slug/media", async (c) => {
    const slug = c.req.param("slug");
    const limit = Number(c.req.query("limit") ?? "30");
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
        const presented = await presentGalleryMedia(m, {
          likesCount: m.likesCount ?? 0,
          liked: guestId ? likedIds.has(m.id) : false,
        });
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
  .get("/:slug/media/:id/download", async (c) => {
    const slug = c.req.param("slug");
    const id = c.req.param("id");

    const [event] = await db.select().from(events).where(eq(events.slug, slug));
    if (!event) return c.json({ error: "Event not found" }, 404);

    if (!event.guestDownloadsEnabled) {
      return c.json({ error: "Downloads are turned off for this event" }, 403);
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
    const slug = c.req.param("slug");
    const id = c.req.param("id");
    const { guestId } = c.req.valid("json");

    const [event] = await db.select().from(events).where(eq(events.slug, slug));
    if (!event) return c.json({ error: "Event not found" }, 404);

    if (!(await hasGalleryAccess(c, event))) {
      return c.json({ error: "Gallery is protected" }, 403);
    }

    if (!canUseFeature(event, "guestLikes")) {
      return c.json({ error: PLAN_FEATURE_ERRORS.guestLikes }, 403);
    }

    const [item] = await db
      .select()
      .from(media)
      .where(and(eq(media.id, id), eq(media.eventId, event.id)));

    if (!item) return c.json({ error: "Media not found" }, 404);

    const [existingLike] = await db
      .select({ id: mediaLikes.id })
      .from(mediaLikes)
      .where(and(eq(mediaLikes.mediaId, id), eq(mediaLikes.guestId, guestId)));

    if (existingLike) {
      return c.json({ likesCount: item.likesCount, liked: true });
    }

    try {
      await db.insert(mediaLikes).values({ mediaId: id, guestId });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const [current] = await db
        .select({ likesCount: media.likesCount })
        .from(media)
        .where(eq(media.id, id));
      return c.json({
        likesCount: current?.likesCount ?? item.likesCount,
        liked: true,
      });
    }

    const [updated] = await db
      .update(media)
      .set({
        likesCount: sql`${media.likesCount} + 1`,
      })
      .where(eq(media.id, id))
      .returning({ likesCount: media.likesCount });

    return c.json({ likesCount: updated.likesCount, liked: true });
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