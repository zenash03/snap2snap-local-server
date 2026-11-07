import { Hono } from "hono";
import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { zValidator } from "@hono/zod-validator";
import { jwt } from "hono/jwt";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { z } from "zod";
import { and, count, desc, eq, gte, ilike, inArray, lte, or, sql, type SQLWrapper } from "drizzle-orm";
import { db } from "@app/shared/db";
import {
  events,
  media,
  organizers,
  platformSettings,
  pricingPlanFeatures,
  pricingPlans,
  systemLogs,
} from "@app/shared/schema";
import { getMaxMediaCount, limitsFromStoredPlan, storedCapabilityColumns } from "../lib/event-limits.js";
import { refreshPlanCatalog } from "../lib/plan-catalog.js";
import { getSignedReadUrl, r2, R2_BUCKET } from "../lib/r2.js";
import { deleteMediaObjects } from "../lib/media-storage.js";
import { presentAdminMedia } from "../lib/media-present.js";
import {
  adminEventMediaQuerySchema,
  adminEventsQuerySchema,
  adminOrganizersQuerySchema,
  adminStatsQuerySchema,
  adminSystemLogsQuerySchema,
  createPricingPlanSchema,
  updateAdminEventPlanSchema,
  updatePlatformSettingsSchema,
  updatePricingPlanSchema,
} from "@app/shared/validators";

const JWT_SECRET = process.env.JWT_SECRET || "";
const SETTINGS_ID = "default";
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const FALLBACK_PRICE_CENTS: Record<string, number> = {
  free: 0,
  premium: 3000,
  pro: 5000,
};

type AdminRange = "7d" | "30d" | "365d";
type StatsBucket = "day" | "month";

type StatsWindow = {
  start: Date;
  end: Date;
  bucket: StatsBucket;
  preset: AdminRange | null;
  from: string;
  to: string;
};

function adminEmails() {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

function asNumber(value: unknown) {
  return Number(value ?? 0);
}

function isUuid(value: string) {
  return UUID_PATTERN.test(value);
}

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

async function requireAdmin(c: Context) {
  const { sub } = c.get("jwtPayload") as { sub: string };
  const [organizer] = await db
    .select({
      id: organizers.id,
      email: organizers.email,
      name: organizers.name,
    })
    .from(organizers)
    .where(eq(organizers.id, sub));

  if (!organizer) {
    return {
      ok: false as const,
      error: c.json({ error: "Organizer not found" }, 401),
    };
  }

  if (!adminEmails().includes(organizer.email.toLowerCase())) {
    return {
      ok: false as const,
      error: c.json({ error: "Admin access required" }, 403),
    };
  }

  return { ok: true as const, admin: organizer };
}

function utcDateString(date: Date) {
  return date.toISOString().slice(0, 10);
}

function parseUtcDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function endOfUtcDay(date: Date) {
  const end = new Date(date);
  end.setUTCHours(23, 59, 59, 999);
  return end;
}

function rangeStart(range: AdminRange) {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const daysBack = range === "7d" ? 6 : range === "30d" ? 29 : 364;
  start.setUTCDate(start.getUTCDate() - daysBack);
  return start;
}

function clockOn(date: Date, time: string | undefined, edge: "start" | "end") {
  const next = new Date(date);
  const match = time?.match(/^(\d{2}):(\d{2})$/);
  if (!match) {
    if (edge === "start") next.setUTCHours(0, 0, 0, 0);
    else next.setUTCHours(23, 59, 59, 999);
    return next;
  }

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (edge === "start") next.setUTCHours(hours, minutes, 0, 0);
  else next.setUTCHours(hours, minutes, 59, 999);
  return next;
}

function resolveStatsWindow(query: {
  range?: AdminRange;
  from?: string;
  to?: string;
  fromTime?: string;
  toTime?: string;
}): StatsWindow {
  if (query.from && query.to) {
    const start = clockOn(parseUtcDate(query.from), query.fromTime, "start");
    const end = clockOn(parseUtcDate(query.to), query.toTime, "end");
    const dayCount =
      Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1;
    const bucket: StatsBucket = dayCount > 31 ? "month" : "day";
    return {
      start,
      end,
      bucket,
      preset: null,
      from: query.from,
      to: query.to,
    };
  }

  const preset = query.range ?? "30d";
  const start = rangeStart(preset);
  const end = endOfUtcDay(new Date());
  return {
    start,
    end,
    bucket: preset === "365d" ? "month" : "day",
    preset,
    from: utcDateString(start),
    to: utcDateString(end),
  };
}

function seriesKeys(window: StatsWindow) {
  if (window.bucket === "month") {
    const keys: string[] = [];
    const cursor = new Date(
      Date.UTC(window.start.getUTCFullYear(), window.start.getUTCMonth(), 1)
    );
    const endKey = `${window.end.getUTCFullYear()}-${String(window.end.getUTCMonth() + 1).padStart(2, "0")}`;
    while (keys.length < 24) {
      const key = `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, "0")}`;
      keys.push(key);
      if (key === endKey) break;
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    }
    return keys;
  }

  const keys: string[] = [];
  const cursor = new Date(window.start);
  cursor.setUTCHours(0, 0, 0, 0);
  while (cursor <= window.end && keys.length < 366) {
    keys.push(utcDateString(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return keys;
}

function bucketSql(column: SQLWrapper, bucket: StatsBucket) {
  const format = bucket === "month" ? "YYYY-MM" : "YYYY-MM-DD";
  return sql<string>`to_char(timezone('UTC', ${column}), ${sql.raw(`'${format}'`)})`;
}

function createdInWindow(column: SQLWrapper, window: StatsWindow) {
  return and(
    gte(column, window.start),
    lte(column, window.end)
  );
}

function paidMoment() {
  return sql`coalesce(${events.paidAt}, ${events.createdAt})`;
}

function paidInWindow(window: StatsWindow) {
  return sql`coalesce(${events.paidAt}, ${events.createdAt}) >= ${window.start.toISOString()} and coalesce(${events.paidAt}, ${events.createdAt}) <= ${window.end.toISOString()}`;
}

async function priceCentsByPlan() {
  const rows = await db
    .select({
      key: pricingPlans.key,
      priceCents: pricingPlans.priceCents,
    })
    .from(pricingPlans);

  const prices = new Map<string, number>(Object.entries(FALLBACK_PRICE_CENTS));
  for (const row of rows) prices.set(row.key, row.priceCents);
  return prices;
}

function emptyPlanCounts() {
  return { free: 0, premium: 0, pro: 0 };
}

async function loadPlan(id: string) {
  const [plan] = await db
    .select()
    .from(pricingPlans)
    .where(eq(pricingPlans.id, id));
  if (!plan) return null;

  const features = await db
    .select({
      label: pricingPlanFeatures.label,
      sortOrder: pricingPlanFeatures.sortOrder,
    })
    .from(pricingPlanFeatures)
    .where(eq(pricingPlanFeatures.planId, id))
    .orderBy(pricingPlanFeatures.sortOrder);

  return {
    id: plan.id,
    key: plan.key,
    name: plan.name,
    priceCents: plan.priceCents,
    originalPriceCents: plan.originalPriceCents,
    billingNote: plan.billingNote,
    description: plan.description,
    badge: plan.badge,
    sortOrder: plan.sortOrder,
    active: plan.active,
    features: features.map((feature) => feature.label),
    capabilities: limitsFromStoredPlan(plan.key, plan),
    createdAt: plan.createdAt,
    updatedAt: plan.updatedAt,
  };
}

async function replacePlanFeatures(
  planId: string,
  features: string[],
  tx: Pick<typeof db, "delete" | "insert">
) {
  await tx.delete(pricingPlanFeatures).where(eq(pricingPlanFeatures.planId, planId));
  if (features.length === 0) return;
  await tx.insert(pricingPlanFeatures).values(
    features.map((label, index) => ({
      planId,
      label,
      sortOrder: index,
    }))
  );
}

const usageColumns = {
  bytes: sql<number>`coalesce(sum(${media.fileSize}), 0)`,
  photoCount: sql<number>`count(${media.id}) filter (where ${media.type} = 'photo')`,
  videoCount: sql<number>`count(${media.id}) filter (where ${media.type} = 'video')`,
  contributorCount: sql<number>`count(distinct nullif(trim(${media.guestName}), ''))`,
};

const authenticate = jwt({ secret: JWT_SECRET, alg: "HS256" });

const adminDeleteMediaSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(200),
});

function downloadFilename(item: {
  id: string;
  mimeType: string;
  guestName: string | null;
  caption: string | null;
}) {
  const ext = (item.mimeType || "application/octet-stream").split("/")[1]?.split("+")[0] || "bin";
  const raw = item.guestName || item.caption?.slice(0, 20) || "upload";
  const base = raw.replace(/[^\w.-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || "upload";
  return `${base}-${item.id.slice(0, 8)}.${ext}`;
}

export const adminRoutes = new Hono()
  .use("*", async (c, next) => {
    try {
      await authenticate(c, next);
    } catch (error) {
      if (error instanceof HTTPException) {
        return c.json({ error: "Unauthorized" }, 401);
      }
      throw error;
    }
  })
  .get("/session", async (c) => {
    const auth = await requireAdmin(c);
    if (!auth.ok) return auth.error;
    return c.json({ admin: auth.admin });
  })
  .get("/stats", zValidator("query", adminStatsQuerySchema), async (c) => {
    const auth = await requireAdmin(c);
    if (!auth.ok) return auth.error;

    const query = c.req.valid("query");
    const window = resolveStatsWindow(query);
    const prices = await priceCentsByPlan();
    const organizerWindow = createdInWindow(organizers.createdAt, window);
    const eventWindow = createdInWindow(events.createdAt, window);

    const [organizerCountRow] = await db
      .select({ count: count() })
      .from(organizers)
      .where(organizerWindow);

    const [eventCountRow] = await db
      .select({ count: count() })
      .from(events)
      .where(eventWindow);

    const planRows = await db
      .select({
        plan: events.plan,
        total: count(),
      })
      .from(events)
      .where(eventWindow)
      .groupBy(events.plan);

    const plans = emptyPlanCounts();
    for (const row of planRows) {
      if (row.plan === "free" || row.plan === "premium" || row.plan === "pro") {
        plans[row.plan] = asNumber(row.total);
      }
    }

    const paidRows = await db
      .select({
        plan: events.plan,
        total: count(),
      })
      .from(events)
      .where(and(eq(events.paymentStatus, "paid"), paidInWindow(window)))
      .groupBy(events.plan);

    let paidPlanCount = 0;
    let revenueCents = 0;
    for (const row of paidRows) {
      const total = asNumber(row.total);
      paidPlanCount += total;
      revenueCents += (prices.get(row.plan) ?? 0) * total;
    }

    const organizerBucket = bucketSql(organizers.createdAt, window.bucket);
    const organizerSeriesRows = await db
      .select({
        bucket: organizerBucket,
        total: count(),
      })
      .from(organizers)
      .where(organizerWindow)
      .groupBy(organizerBucket);

    const paidBucket = bucketSql(paidMoment(), window.bucket);
    const paidSeriesRows = await db
      .select({
        bucket: paidBucket,
        plan: events.plan,
        total: count(),
      })
      .from(events)
      .where(and(eq(events.paymentStatus, "paid"), paidInWindow(window)))
      .groupBy(paidBucket, events.plan);

    const eventBucket = bucketSql(events.createdAt, window.bucket);
    const eventSeriesRows = await db
      .select({
        bucket: eventBucket,
        total: count(),
      })
      .from(events)
      .where(eventWindow)
      .groupBy(eventBucket);

    const organizersByBucket = new Map(
      organizerSeriesRows.map((row) => [row.bucket, asNumber(row.total)])
    );
    const eventsByBucket = new Map(
      eventSeriesRows.map((row) => [row.bucket, asNumber(row.total)])
    );
    const revenueByBucket = new Map<string, number>();
    for (const row of paidSeriesRows) {
      const current = revenueByBucket.get(row.bucket) ?? 0;
      revenueByBucket.set(
        row.bucket,
        current + (prices.get(row.plan) ?? 0) * asNumber(row.total)
      );
    }

    const series = seriesKeys(window).map((bucket) => ({
      bucket,
      organizers: organizersByBucket.get(bucket) ?? 0,
      events: eventsByBucket.get(bucket) ?? 0,
      revenueCents: revenueByBucket.get(bucket) ?? 0,
    }));

    const recentEvents = await db
      .select({
        id: events.id,
        name: events.name,
        slug: events.slug,
        plan: events.plan,
        paymentStatus: events.paymentStatus,
        createdAt: events.createdAt,
        organizerId: organizers.id,
        organizerName: organizers.name,
        organizerEmail: organizers.email,
      })
      .from(events)
      .innerJoin(organizers, eq(events.organizerId, organizers.id))
      .orderBy(desc(events.createdAt))
      .limit(10);

    return c.json({
      range: window.preset,
      from: window.from,
      to: window.to,
      summary: {
        organizerCount: asNumber(organizerCountRow?.count),
        eventCount: asNumber(eventCountRow?.count),
        paidPlanCount,
        revenueCents,
        plans,
      },
      series,
      recentEvents,
    });
  })
  .get(
    "/organizers",
    zValidator("query", adminOrganizersQuerySchema),
    async (c) => {
      const auth = await requireAdmin(c);
      if (!auth.ok) return auth.error;

      const { q, limit, offset } = c.req.valid("query");
      const term = q?.replace(/[%_\\]/g, "").trim();
      const filter = term
        ? or(
            ilike(organizers.email, `%${term}%`),
            ilike(organizers.name, `%${term}%`)
          )
        : undefined;

      const [totalRow] = await db
        .select({ count: count() })
        .from(organizers)
        .where(filter ?? sql`true`);

      const rows = await db
        .select({
          id: organizers.id,
          email: organizers.email,
          name: organizers.name,
          createdAt: organizers.createdAt,
          eventCount: sql<number>`count(distinct ${events.id})`,
          ...usageColumns,
        })
        .from(organizers)
        .leftJoin(events, eq(events.organizerId, organizers.id))
        .leftJoin(media, eq(media.eventId, events.id))
        .where(filter ?? sql`true`)
        .groupBy(organizers.id)
        .orderBy(desc(organizers.createdAt))
        .limit(limit)
        .offset(offset);

      return c.json({
        total: asNumber(totalRow?.count),
        organizers: rows.map((row) => ({
          id: row.id,
          email: row.email,
          name: row.name,
          createdAt: row.createdAt,
          eventCount: asNumber(row.eventCount),
          bytes: asNumber(row.bytes),
          photoCount: asNumber(row.photoCount),
          videoCount: asNumber(row.videoCount),
          contributorCount: asNumber(row.contributorCount),
        })),
      });
    }
  )
  .get("/organizers/:id", async (c) => {
    const auth = await requireAdmin(c);
    if (!auth.ok) return auth.error;

    const id = c.req.param("id");
    if (!isUuid(id)) return c.json({ error: "Invalid organizer id" }, 400);

    const [organizer] = await db
      .select({
        id: organizers.id,
        email: organizers.email,
        name: organizers.name,
        createdAt: organizers.createdAt,
        onboardingCompleted: organizers.onboardingCompleted,
      })
      .from(organizers)
      .where(eq(organizers.id, id));

    if (!organizer) return c.json({ error: "Organizer not found" }, 404);

    const [usage] = await db
      .select(usageColumns)
      .from(events)
      .leftJoin(media, eq(media.eventId, events.id))
      .where(eq(events.organizerId, id));

    const eventRows = await db
      .select({
        id: events.id,
        name: events.name,
        slug: events.slug,
        plan: events.plan,
        paymentStatus: events.paymentStatus,
        createdAt: events.createdAt,
        ...usageColumns,
      })
      .from(events)
      .leftJoin(media, eq(media.eventId, events.id))
      .where(eq(events.organizerId, id))
      .groupBy(events.id)
      .orderBy(desc(events.createdAt));

    const planCounts = emptyPlanCounts();
    for (const event of eventRows) {
      planCounts[event.plan] += 1;
    }

    return c.json({
      organizer,
      usage: {
        bytes: asNumber(usage?.bytes),
        photoCount: asNumber(usage?.photoCount),
        videoCount: asNumber(usage?.videoCount),
        contributorCount: asNumber(usage?.contributorCount),
        eventCount: eventRows.length,
        plans: planCounts,
      },
      events: eventRows.map((event) => ({
        id: event.id,
        name: event.name,
        slug: event.slug,
        plan: event.plan,
        paymentStatus: event.paymentStatus,
        createdAt: event.createdAt,
        bytes: asNumber(event.bytes),
        photoCount: asNumber(event.photoCount),
        videoCount: asNumber(event.videoCount),
        contributorCount: asNumber(event.contributorCount),
      })),
    });
  })
  .get("/events", zValidator("query", adminEventsQuerySchema), async (c) => {
    const auth = await requireAdmin(c);
    if (!auth.ok) return auth.error;

    const { limit, offset, q, plan, payment } = c.req.valid("query");
    const term = q?.replace(/[%_\\]/g, "").trim();
    const filters = [
      term
        ? or(
            ilike(events.name, `%${term}%`),
            ilike(events.slug, `%${term}%`),
            ilike(organizers.email, `%${term}%`),
            ilike(organizers.name, `%${term}%`)
          )
        : undefined,
      plan ? eq(events.plan, plan) : undefined,
      payment ? eq(events.paymentStatus, payment) : undefined,
    ].filter((item) => item !== undefined);
    const where = filters.length > 0 ? and(...filters) : sql`true`;

    const [totalRow] = await db
      .select({ count: count() })
      .from(events)
      .innerJoin(organizers, eq(events.organizerId, organizers.id))
      .where(where);

    const rows = await db
      .select({
        id: events.id,
        name: events.name,
        slug: events.slug,
        plan: events.plan,
        paymentStatus: events.paymentStatus,
        createdAt: events.createdAt,
        organizerId: organizers.id,
        organizerName: organizers.name,
        organizerEmail: organizers.email,
        mediaCount: sql<number>`count(${media.id})`,
        bytes: sql<number>`coalesce(sum(${media.fileSize}), 0)`,
        contributorCount: sql<number>`count(distinct nullif(trim(${media.guestName}), ''))`,
      })
      .from(events)
      .innerJoin(organizers, eq(events.organizerId, organizers.id))
      .leftJoin(media, eq(media.eventId, events.id))
      .where(where)
      .groupBy(events.id, organizers.id)
      .orderBy(desc(events.createdAt))
      .limit(limit)
      .offset(offset);

    return c.json({
      total: asNumber(totalRow?.count),
      events: rows.map((row) => ({
        ...row,
        mediaCount: asNumber(row.mediaCount),
        bytes: asNumber(row.bytes),
        contributorCount: asNumber(row.contributorCount),
      })),
    });
  })
  .get("/events/:id", zValidator("query", adminEventMediaQuerySchema), async (c) => {
    const auth = await requireAdmin(c);
    if (!auth.ok) return auth.error;

    const id = c.req.param("id");
    if (!isUuid(id)) return c.json({ error: "Invalid event id" }, 400);

    const { limit, offset } = c.req.valid("query");
    const [event] = await db
      .select({
        id: events.id,
        name: events.name,
        slug: events.slug,
        category: events.category,
        eventDate: events.eventDate,
        plan: events.plan,
        paymentStatus: events.paymentStatus,
        uploadsEnabled: events.uploadsEnabled,
        maxMediaCount: events.maxMediaCount,
        createdAt: events.createdAt,
        paidAt: events.paidAt,
        organizerId: organizers.id,
        organizerName: organizers.name,
        organizerEmail: organizers.email,
      })
      .from(events)
      .innerJoin(organizers, eq(events.organizerId, organizers.id))
      .where(eq(events.id, id));

    if (!event) return c.json({ error: "Event not found" }, 404);

    await refreshPlanCatalog();

    const [usage] = await db
      .select(usageColumns)
      .from(media)
      .where(eq(media.eventId, id));

    const [mediaTotalRow] = await db
      .select({ count: count() })
      .from(media)
      .where(eq(media.eventId, id));

    const mediaRows = await db
      .select({
        id: media.id,
        type: media.type,
        mimeType: media.mimeType,
        fileSize: media.fileSize,
        guestName: media.guestName,
        caption: media.caption,
        status: media.status,
        createdAt: media.createdAt,
        storageKey: media.storageKey,
        thumbnailKey: media.thumbnailKey,
        previewKey: media.previewKey,
      })
      .from(media)
      .where(eq(media.eventId, id))
      .orderBy(desc(media.createdAt))
      .limit(limit)
      .offset(offset);

    const items = await Promise.all(mediaRows.map((item) => presentAdminMedia(item)));

    return c.json({
      event: {
        ...event,
        maxMediaCount: getMaxMediaCount(event),
      },
      usage: {
        bytes: asNumber(usage?.bytes),
        photoCount: asNumber(usage?.photoCount),
        videoCount: asNumber(usage?.videoCount),
        contributorCount: asNumber(usage?.contributorCount),
        mediaCount: asNumber(mediaTotalRow?.count),
      },
      media: items,
    });
  })
  .get("/events/:id/files", async (c) => {
    const auth = await requireAdmin(c);
    if (!auth.ok) return auth.error;

    const id = c.req.param("id");
    if (!isUuid(id)) return c.json({ error: "Invalid event id" }, 400);

    const [event] = await db.select({ id: events.id }).from(events).where(eq(events.id, id));
    if (!event) return c.json({ error: "Event not found" }, 404);

    const rows = await db
      .select({
        id: media.id,
        type: media.type,
        mimeType: media.mimeType,
        guestName: media.guestName,
        caption: media.caption,
        fileSize: media.fileSize,
      })
      .from(media)
      .where(eq(media.eventId, id))
      .orderBy(desc(media.createdAt))
      .limit(5000);

    return c.json({
      items: rows.map((item) => ({
        ...item,
        filename: downloadFilename(item),
      })),
    });
  })
  .get("/events/:id/media/:mediaId/download", async (c) => {
    const auth = await requireAdmin(c);
    if (!auth.ok) return auth.error;

    const id = c.req.param("id");
    const mediaId = c.req.param("mediaId");
    if (!isUuid(id) || !isUuid(mediaId)) return c.json({ error: "Invalid id" }, 400);

    const [item] = await db
      .select()
      .from(media)
      .where(and(eq(media.id, mediaId), eq(media.eventId, id)));
    if (!item) return c.json({ error: "Media not found" }, 404);

    const object = await r2.send(
      new GetObjectCommand({
        Bucket: R2_BUCKET,
        Key: item.storageKey,
      })
    );
    if (!object.Body) return c.json({ error: "File not found" }, 404);

    const bytes = await object.Body.transformToByteArray();
    const filename = downloadFilename(item);
    return c.body(Buffer.from(bytes), 200, {
      "Content-Type": item.mimeType,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(bytes.byteLength),
    });
  })
  .post("/events/:id/media/delete", zValidator("json", adminDeleteMediaSchema), async (c) => {
    const auth = await requireAdmin(c);
    if (!auth.ok) return auth.error;

    const id = c.req.param("id");
    if (!isUuid(id)) return c.json({ error: "Invalid event id" }, 400);

    const { ids } = c.req.valid("json");
    const rows = await db
      .select()
      .from(media)
      .where(and(eq(media.eventId, id), inArray(media.id, ids)));
    if (rows.length === 0) return c.json({ error: "Media not found" }, 404);

    const deleted: string[] = [];
    const failed: string[] = [];
    for (const item of rows) {
      try {
        await deleteMediaObjects(item);
        await db.delete(media).where(eq(media.id, item.id));
        deleted.push(item.id);
      } catch {
        failed.push(item.id);
      }
    }

    if (deleted.length === 0) {
      return c.json({ error: "Failed to delete the selected files" }, 500);
    }
    return c.json({ deleted, failed });
  })
  .patch("/events/:id", zValidator("json", updateAdminEventPlanSchema), async (c) => {
    const auth = await requireAdmin(c);
    if (!auth.ok) return auth.error;

    const id = c.req.param("id");
    if (!isUuid(id)) return c.json({ error: "Invalid event id" }, 400);

    const { plan } = c.req.valid("json");
    await refreshPlanCatalog();
    const [existing] = await db
      .select({ id: events.id, paidAt: events.paidAt })
      .from(events)
      .where(eq(events.id, id));
    if (!existing) return c.json({ error: "Event not found" }, 404);

    const [updated] = await db
      .update(events)
      .set({
        plan,
        maxMediaCount: getMaxMediaCount({
          plan,
          paymentStatus: plan === "free" ? "free" : "paid",
        }),
        paymentStatus: plan === "free" ? "free" : "paid",
        paidAt: plan === "free" ? null : existing.paidAt ?? new Date(),
      })
      .where(eq(events.id, id))
      .returning({
        id: events.id,
        plan: events.plan,
        paymentStatus: events.paymentStatus,
        maxMediaCount: events.maxMediaCount,
        paidAt: events.paidAt,
      });

    return c.json({ event: updated });
  })
  .get("/plans", async (c) => {
    const auth = await requireAdmin(c);
    if (!auth.ok) return auth.error;

    const plans = await db
      .select()
      .from(pricingPlans)
      .orderBy(pricingPlans.sortOrder, pricingPlans.createdAt);
    const features = await db
      .select()
      .from(pricingPlanFeatures)
      .orderBy(pricingPlanFeatures.sortOrder);

    const featuresByPlan = new Map<string, string[]>();
    for (const feature of features) {
      const list = featuresByPlan.get(feature.planId) ?? [];
      list.push(feature.label);
      featuresByPlan.set(feature.planId, list);
    }

    return c.json({
      plans: plans.map((plan) => ({
        id: plan.id,
        key: plan.key,
        name: plan.name,
        priceCents: plan.priceCents,
        originalPriceCents: plan.originalPriceCents,
        billingNote: plan.billingNote,
        description: plan.description,
        badge: plan.badge,
        sortOrder: plan.sortOrder,
        active: plan.active,
        features: featuresByPlan.get(plan.id) ?? [],
        capabilities: limitsFromStoredPlan(plan.key, plan),
        updatedAt: plan.updatedAt,
      })),
    });
  })
  .post("/plans", zValidator("json", createPricingPlanSchema), async (c) => {
    const auth = await requireAdmin(c);
    if (!auth.ok) return auth.error;

    const body = c.req.valid("json");
    try {
      const plan = await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(pricingPlans)
          .values({
            key: body.key,
            name: body.name,
            priceCents: body.priceCents,
            originalPriceCents: body.originalPriceCents,
            billingNote: body.billingNote,
            description: body.description,
            badge: body.badge || null,
            sortOrder: body.sortOrder,
            active: body.active,
            ...storedCapabilityColumns(body.capabilities),
          })
          .returning({ id: pricingPlans.id });

        await replacePlanFeatures(created.id, body.features, tx);
        return created;
      });

      await refreshPlanCatalog();
      return c.json({ plan: await loadPlan(plan.id) }, 201);
    } catch (error) {
      if (isUniqueViolation(error)) {
        return c.json({ error: "A plan with that key already exists" }, 409);
      }
      throw error;
    }
  })
  .get("/plans/:id", async (c) => {
    const auth = await requireAdmin(c);
    if (!auth.ok) return auth.error;

    const id = c.req.param("id");
    if (!isUuid(id)) return c.json({ error: "Invalid plan id" }, 400);

    const plan = await loadPlan(id);
    if (!plan) return c.json({ error: "Plan not found" }, 404);
    return c.json({ plan });
  })
  .patch("/plans/:id", zValidator("json", updatePricingPlanSchema), async (c) => {
    const auth = await requireAdmin(c);
    if (!auth.ok) return auth.error;

    const id = c.req.param("id");
    if (!isUuid(id)) return c.json({ error: "Invalid plan id" }, 400);

    const body = c.req.valid("json");
    const existing = await loadPlan(id);
    if (!existing) return c.json({ error: "Plan not found" }, 404);

    await db.transaction(async (tx) => {
      await tx
        .update(pricingPlans)
        .set({
          name: body.name,
          priceCents: body.priceCents,
          originalPriceCents: body.originalPriceCents,
          billingNote: body.billingNote,
          description: body.description,
          badge: body.badge || null,
          sortOrder: body.sortOrder,
          active: body.active,
          updatedAt: new Date(),
          ...storedCapabilityColumns(body.capabilities),
        })
        .where(eq(pricingPlans.id, id));
      await replacePlanFeatures(id, body.features, tx);
    });

    await refreshPlanCatalog();
    return c.json({ plan: await loadPlan(id) });
  })
  .get("/settings", async (c) => {
    const auth = await requireAdmin(c);
    if (!auth.ok) return auth.error;

    const [settings] = await db
      .select()
      .from(platformSettings)
      .where(eq(platformSettings.id, SETTINGS_ID));

    if (settings) return c.json({ settings });

    const [created] = await db
      .insert(platformSettings)
      .values({ id: SETTINGS_ID })
      .returning();

    return c.json({ settings: created });
  })
  .patch(
    "/settings",
    zValidator("json", updatePlatformSettingsSchema),
    async (c) => {
      const auth = await requireAdmin(c);
      if (!auth.ok) return auth.error;

      const body = c.req.valid("json");
      const [settings] = await db
        .insert(platformSettings)
        .values({
          id: SETTINGS_ID,
          siteName: body.siteName,
          supportEmail: body.supportEmail,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: platformSettings.id,
          set: {
            siteName: body.siteName,
            supportEmail: body.supportEmail,
            updatedAt: new Date(),
          },
        })
        .returning();

      return c.json({ settings });
    }
  )
  .get("/system-logs", zValidator("query", adminSystemLogsQuerySchema), async (c) => {
    const auth = await requireAdmin(c);
    if (!auth.ok) return auth.error;

    const { limit, offset, level, category } = c.req.valid("query");
    const filters = [
      level ? eq(systemLogs.level, level) : undefined,
      category ? eq(systemLogs.category, category) : undefined,
    ].filter((item) => item !== undefined);
    const where = filters.length > 0 ? and(...filters) : sql`true`;

    const [totalRow] = await db.select({ count: count() }).from(systemLogs).where(where);

    const rows = await db
      .select()
      .from(systemLogs)
      .where(where)
      .orderBy(desc(systemLogs.createdAt))
      .limit(limit)
      .offset(offset);

    return c.json({
      total: asNumber(totalRow?.count),
      logs: rows.map((row) => ({
        id: row.id,
        level: row.level,
        category: row.category,
        message: row.message,
        metadata: row.metadata,
        eventSlug: row.eventSlug,
        clientIp: row.clientIp,
        createdAt: row.createdAt?.toISOString(),
      })),
    });
  });
