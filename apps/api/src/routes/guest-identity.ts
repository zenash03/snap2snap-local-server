import { randomInt } from "node:crypto";
import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { db } from "@app/shared/db";
import { events, guestEmailOtps, guestProfiles } from "@app/shared/schema";
import {
  guestRecoveryRequestSchema,
  guestRecoveryVerifySchema,
  guestSessionSchema,
} from "@app/shared/validators";
import { clientIp } from "../lib/client-ip.js";
import { consumeSharedRateLimit } from "../lib/distributed-rate-limit.js";
import { createGuestMailer } from "../lib/guest-mail.js";
import {
  OTP_MAX_ATTEMPTS,
  OTP_TTL_MS,
  bindVerifiedEmail,
  hashOtp,
  normalizeEmail,
  redactLogMetadata,
  verifyOtpDecision,
} from "../lib/guest-identity-rules.js";
import {
  checkInGuest,
  guestWriteAllowed,
  issueGuestSession,
  readGuestSession,
} from "../lib/guest-session.js";
import { RATE_LIMIT_POLICY } from "../lib/rate-limit-policy.js";
import { recordSystemLog } from "../lib/system-log.js";

const mailer = createGuestMailer();

function limited(c: { header: (name: string, value: string) => void }, retryAfterSeconds: number) {
  c.header("Retry-After", String(retryAfterSeconds));
  return { error: "Too many requests. Please wait a moment and try again." } as const;
}

async function loadEvent(slug: string) {
  const [event] = await db.select().from(events).where(eq(events.slug, slug)).limit(1);
  return event ?? null;
}

export const guestIdentityRoutes = new Hono()
  .post("/:slug/guest/session", zValidator("json", guestSessionSchema), async (c) => {
    if (!guestWriteAllowed(c)) return c.json({ error: "Request was rejected" }, 403);
    const event = await loadEvent(c.req.param("slug"));
    if (!event) return c.json({ error: "Event not found" }, 404);
    const body = c.req.valid("json");
    const session = await checkInGuest({
      c,
      eventId: event.id,
      slug: event.slug,
      displayName: body.displayName,
      legacyGuestId: body.legacyGuestId,
    });
    return c.json(session);
  })
  .get("/:slug/guest/session", async (c) => {
    const event = await loadEvent(c.req.param("slug"));
    if (!event) return c.json({ error: "Event not found" }, 404);
    const guestId = await readGuestSession(c, event.id, event.slug);
    if (!guestId) return c.json({ error: "Guest session not found" }, 401);
    const [profile] = await db
      .select({
        guestId: guestProfiles.guestId,
        displayName: guestProfiles.displayName,
        emailVerifiedAt: guestProfiles.emailVerifiedAt,
      })
      .from(guestProfiles)
      .where(and(eq(guestProfiles.eventId, event.id), eq(guestProfiles.guestId, guestId)))
      .limit(1);
    if (!profile) return c.json({ error: "Guest session not found" }, 401);
    return c.json({
      guestId: profile.guestId,
      displayName: profile.displayName,
      emailVerified: Boolean(profile.emailVerifiedAt),
    });
  })
  .post(
    "/:slug/guest/recovery/request",
    zValidator("json", guestRecoveryRequestSchema),
    async (c) => {
      if (!guestWriteAllowed(c)) return c.json({ error: "Request was rejected" }, 403);
      const slug = c.req.param("slug");
      const event = await loadEvent(slug);
      if (!event) return c.json({ error: "Event not found" }, 404);
      if (!mailer.configured) {
        return c.json(
          { error: "Email delivery is not configured. Set RESEND_API_KEY and GUEST_OTP_FROM, or GUEST_OTP_WEBHOOK_URL." },
          503
        );
      }

      const email = normalizeEmail(c.req.valid("json").email);
      const ip = clientIp(c);
      const ipDecision = await consumeSharedRateLimit(
        `otp-request:ip:${ip}`,
        RATE_LIMIT_POLICY.otpRequestPerIpPerMinute
      );
      const emailDecision = await consumeSharedRateLimit(
        `otp-request:email:${event.id}:${email}`,
        RATE_LIMIT_POLICY.otpRequestPerEmailPer10Minutes,
        10 * 60 * 1000
      );
      if (!ipDecision.allowed || !emailDecision.allowed) {
        recordSystemLog({
          level: "warn",
          category: "otp_rate_limit",
          message: "OTP request rate limit exceeded",
          clientIp: ip,
          eventSlug: slug,
          metadata: redactLogMetadata({ emailDomain: email.split("@")[1] ?? "" }),
        });
        const retry = Math.max(ipDecision.retryAfterSeconds, emailDecision.retryAfterSeconds);
        return c.json(limited(c, retry), 429);
      }

      const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
      await db.insert(guestEmailOtps).values({
        eventId: event.id,
        emailNormalized: email,
        otpHash: hashOtp(code, process.env.JWT_SECRET || ""),
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      });

      try {
        await mailer.sendOtp({ to: email, code, eventName: event.name });
      } catch (error) {
        recordSystemLog({
          level: "error",
          category: "otp_delivery",
          message: error instanceof Error ? error.message : "OTP delivery failed",
          clientIp: ip,
          eventSlug: slug,
        });
        return c.json({ error: "Could not send a verification code right now." }, 502);
      }

      return c.json({
        ok: true,
        message: "If this address can be used for this event, a verification code was sent.",
      });
    }
  )
  .post(
    "/:slug/guest/recovery/verify",
    zValidator("json", guestRecoveryVerifySchema),
    async (c) => {
      if (!guestWriteAllowed(c)) return c.json({ error: "Request was rejected" }, 403);
      const slug = c.req.param("slug");
      const event = await loadEvent(slug);
      if (!event) return c.json({ error: "Event not found" }, 404);

      const ip = clientIp(c);
      const decision = await consumeSharedRateLimit(
        `otp-verify:ip:${ip}`,
        RATE_LIMIT_POLICY.otpVerifyPerIpPerMinute
      );
      if (!decision.allowed) return c.json(limited(c, decision.retryAfterSeconds), 429);

      const email = normalizeEmail(c.req.valid("json").email);
      const code = c.req.valid("json").code;
      const now = new Date();
      const [row] = await db
        .select()
        .from(guestEmailOtps)
        .where(
          and(
            eq(guestEmailOtps.eventId, event.id),
            eq(guestEmailOtps.emailNormalized, email),
            isNull(guestEmailOtps.consumedAt),
            gt(guestEmailOtps.expiresAt, new Date(now.getTime() - OTP_TTL_MS))
          )
        )
        .orderBy(desc(guestEmailOtps.createdAt))
        .limit(1);

      const verdict = verifyOtpDecision(
        row
          ? {
              otpHash: row.otpHash,
              expiresAt: row.expiresAt,
              attempts: row.attempts,
              consumedAt: row.consumedAt,
            }
          : null,
        code,
        process.env.JWT_SECRET || "",
        now
      );

      if (!verdict.ok) {
        if (row && verdict.reason === "mismatch") {
          const attempts = row.attempts + 1;
          await db
            .update(guestEmailOtps)
            .set({
              attempts,
              consumedAt: attempts >= OTP_MAX_ATTEMPTS ? now : null,
            })
            .where(eq(guestEmailOtps.id, row.id));
          if (attempts >= 3) {
            recordSystemLog({
              level: "warn",
              category: "otp_failed",
              message: "Repeated failed guest verification attempts",
              clientIp: ip,
              eventSlug: slug,
              metadata: redactLogMetadata({ attempts, emailDomain: email.split("@")[1] ?? "" }),
            });
          }
        }
        return c.json({ error: "That code is invalid or has expired." }, 400);
      }

      await db
        .update(guestEmailOtps)
        .set({ consumedAt: now })
        .where(eq(guestEmailOtps.id, row!.id));

      const [existing] = await db
        .select({ guestId: guestProfiles.guestId })
        .from(guestProfiles)
        .where(
          and(eq(guestProfiles.eventId, event.id), eq(guestProfiles.emailNormalized, email))
        )
        .limit(1);
      const sessionGuestId = await readGuestSession(c, event.id, event.slug);
      const bound = bindVerifiedEmail({
        existingGuestId: existing?.guestId ?? null,
        sessionGuestId,
      });
      if (!bound.ok) return c.json({ error: bound.error }, 400);

      if (!existing) {
        await db
          .update(guestProfiles)
          .set({ emailNormalized: email, emailVerifiedAt: now, updatedAt: now })
          .where(
            and(eq(guestProfiles.eventId, event.id), eq(guestProfiles.guestId, bound.guestId))
          );
      }

      await issueGuestSession(c, event.id, event.slug, bound.guestId);
      const [profile] = await db
        .select({
          guestId: guestProfiles.guestId,
          displayName: guestProfiles.displayName,
        })
        .from(guestProfiles)
        .where(and(eq(guestProfiles.eventId, event.id), eq(guestProfiles.guestId, bound.guestId)))
        .limit(1);

      return c.json({
        guestId: profile?.guestId ?? bound.guestId,
        displayName: profile?.displayName ?? "Guest",
        emailVerified: true,
        restored: bound.restored,
      });
    }
  );
