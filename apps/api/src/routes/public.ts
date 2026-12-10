import { Hono } from "hono";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { count, desc, eq } from "drizzle-orm";
import { rateLimiter } from "hono-rate-limiter";
import crypto from "node:crypto";

import { db } from "@app/shared/db";
import {
  events,
  guideComments,
  media,
  organizers,
  pricingPlans,
  pricingPlanFeatures,
  testimonials,
} from "@app/shared/schema";
import {
  createGuideCommentSchema,
  createTestimonialSchema,
  clientLogSchema,
  guideSlugParamSchema,
  testimonialPhotoUploadSchema,
} from "@app/shared/validators";
import { r2Signer, R2_BUCKET, getSignedUploadUrl } from "../lib/r2.js";
import { clientIp } from "../lib/client-ip.js";
import { recordSystemLog } from "../lib/system-log.js";
import { cached } from "../lib/ttl-cache.js";

/** Marketing / catalog reads change slowly — cache to protect the DB. */
const PUBLIC_STATS_TTL_MS = 5 * 60 * 1000;
const PUBLIC_PRICING_TTL_MS = 5 * 60 * 1000;
const PUBLIC_TESTIMONIALS_TTL_MS = 5 * 60 * 1000;

function publicCacheHeaders(maxAgeSeconds: number) {
  return {
    "Cache-Control": `public, max-age=${maxAgeSeconds}, s-maxage=${maxAgeSeconds}`,
  };
}

const commentRateLimiter = rateLimiter({
  windowMs: 60 * 1000,
  limit: 5,
  standardHeaders: "draft-6",
  keyGenerator: clientIp,
});

const clientLogRateLimiter = rateLimiter({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: "draft-6",
  keyGenerator: (c) => `client-log:${clientIp(c)}`,
});

const reviewRateLimiter = rateLimiter({
  windowMs: 60 * 1000,
  limit: 5,
  standardHeaders: "draft-6",
  keyGenerator: clientIp,
});

export const publicRoutes = new Hono()
  .get("/stats", async (c) => {
    const stats = await cached("public:stats", PUBLIC_STATS_TTL_MS, async () => {
      const [mediaCountRow] = await db.select({ count: count() }).from(media);
      const [eventCountRow] = await db.select({ count: count() }).from(events);
      const [hostCountRow] = await db.select({ count: count() }).from(organizers);

      return {
        totalMedia: Number(mediaCountRow?.count ?? 0),
        totalEvents: Number(eventCountRow?.count ?? 0),
        totalHosts: Number(hostCountRow?.count ?? 0),
      };
    });

    return c.json(stats, 200, publicCacheHeaders(300));
  })

  .get("/pricing-plans", async (c) => {
    const payload = await cached(
      "public:pricing-plans",
      PUBLIC_PRICING_TTL_MS,
      async () => {
        const plans = await db
          .select()
          .from(pricingPlans)
          .where(eq(pricingPlans.active, true))
          .orderBy(pricingPlans.sortOrder);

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

        return {
          plans: plans.map((plan) => ({
            key: plan.key,
            name: plan.name,
            priceCents: plan.priceCents,
            originalPriceCents: plan.originalPriceCents,
            billingNote: plan.billingNote,
            description: plan.description,
            badge: plan.badge,
            features: featuresByPlan.get(plan.id) ?? [],
          })),
        };
      }
    );

    return c.json(payload, 200, publicCacheHeaders(300));
  })

  .get("/testimonials", async (c) => {
    const payload = await cached(
      "public:testimonials",
      PUBLIC_TESTIMONIALS_TTL_MS,
      async () => {
        const rows = await db
          .select()
          .from(testimonials)
          .where(eq(testimonials.published, true))
          .orderBy(desc(testimonials.featured), desc(testimonials.createdAt))
          .limit(20);

        const items = await Promise.all(
          rows.map(async (row) => ({
            id: row.id,
            authorName: row.authorName,
            authorRole: row.authorRole,
            category: row.category,
            rating: row.rating,
            quote: row.quote,
            verified: row.verified,
            createdAt: row.createdAt,
            photoUrl: row.photoKey
              ? await getSignedUrl(
                  r2Signer,
                  new GetObjectCommand({ Bucket: R2_BUCKET, Key: row.photoKey }),
                  { expiresIn: 3600 }
                )
              : null,
          }))
        );

        return { testimonials: items };
      }
    );

    return c.json(payload, 200, publicCacheHeaders(300));
  })

  .post("/client-logs", clientLogRateLimiter, async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = clientLogSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: "Invalid log payload" }, 400);
    }

    const ip = clientIp(c);
    const { category, message, eventSlug, statusCode, step } = parsed.data;

    recordSystemLog({
      level: "error",
      category,
      message,
      eventSlug,
      clientIp: ip,
      metadata: { statusCode, step, source: "client" },
    });
    console.error("[client_log]", { ip, eventSlug, message, statusCode, step });

    return c.json({ ok: true }, 201);
  })

  .post("/testimonials/upload-url", reviewRateLimiter, async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = testimonialPhotoUploadSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.flatten() }, 400);
    }

    const key = `testimonials/${Date.now()}-${crypto.randomUUID()}`;
    const command = new PutObjectCommand({
      Bucket: R2_BUCKET,
      Key: key,
      ContentType: parsed.data.contentType,
      ContentLength: parsed.data.fileSize,
    });
    const uploadUrl = await getSignedUploadUrl(command);

    return c.json({ uploadUrl, key });
  })

  .post("/testimonials", reviewRateLimiter, async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = createTestimonialSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.flatten() }, 400);
    }

    const [testimonial] = await db
      .insert(testimonials)
      .values({
        authorName: parsed.data.authorName,
        authorEmail: parsed.data.authorEmail,
        rating: parsed.data.rating,
        quote: parsed.data.quote,
        photoKey: parsed.data.photoKey,
        source: "guest",
        category: "other",
        verified: false,
        published: false,
      })
      .returning({ id: testimonials.id });

    return c.json(
      {
        testimonial,
        message: "Thanks! Your review will appear on the wall once it's reviewed.",
      },
      201
    );
  })

  .get("/guides/:slug/comments", async (c) => {
    const slugResult = guideSlugParamSchema.safeParse(c.req.param("slug"));
    if (!slugResult.success) {
      return c.json({ error: "Invalid guide slug" }, 400);
    }

    const rows = await db
      .select({
        id: guideComments.id,
        authorName: guideComments.authorName,
        body: guideComments.body,
        createdAt: guideComments.createdAt,
      })
      .from(guideComments)
      .where(eq(guideComments.guideSlug, slugResult.data))
      .orderBy(desc(guideComments.createdAt))
      .limit(100);

    return c.json({ comments: rows });
  })

  .post("/guides/:slug/comments", commentRateLimiter, async (c) => {
    const slugResult = guideSlugParamSchema.safeParse(c.req.param("slug"));
    if (!slugResult.success) {
      return c.json({ error: "Invalid guide slug" }, 400);
    }

    const body = await c.req.json().catch(() => null);
    const parsed = createGuideCommentSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.flatten() }, 400);
    }

    const [comment] = await db
      .insert(guideComments)
      .values({
        guideSlug: slugResult.data,
        authorName: parsed.data.authorName,
        authorEmail: parsed.data.authorEmail,
        body: parsed.data.body,
      })
      .returning({
        id: guideComments.id,
        authorName: guideComments.authorName,
        body: guideComments.body,
        createdAt: guideComments.createdAt,
      });

    return c.json({ comment }, 201);
  });