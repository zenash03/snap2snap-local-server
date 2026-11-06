import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { db } from "@app/shared/db";
import { guestProfiles, guestSessions, media } from "@app/shared/schema";
import {
  GUEST_COOKIE_MAX_AGE_SECONDS,
  browserWriteAllowed,
  guestCookieName,
  resolveGuestOnCheckIn,
} from "./guest-identity-rules.js";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function cookieOptions(slug: string) {
  const sameSite = process.env.GUEST_COOKIE_SAMESITE === "none" ? "None" : "Lax";
  const secure = sameSite === "None" || process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure,
    sameSite,
    path: "/",
    maxAge: GUEST_COOKIE_MAX_AGE_SECONDS,
  } as const;
}

export function guestWriteAllowed(c: Context) {
  if (c.req.header("x-snap-request") !== "1") return false;
  const allowed = (process.env.CORS_ORIGIN ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  return browserWriteAllowed(c.req.header("origin"), allowed);
}

export async function readGuestSession(c: Context, eventId: string, slug: string) {
  const token = getCookie(c, guestCookieName(slug));
  if (!token) return null;
  const tokenHash = hashToken(token);
  const [row] = await db
    .select({ guestId: guestSessions.guestId })
    .from(guestSessions)
    .where(
      and(
        eq(guestSessions.tokenHash, tokenHash),
        eq(guestSessions.eventId, eventId),
        gt(guestSessions.expiresAt, new Date())
      )
    )
    .limit(1);
  return row?.guestId ?? null;
}

export async function issueGuestSession(c: Context, eventId: string, slug: string, guestId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + GUEST_COOKIE_MAX_AGE_SECONDS * 1000);
  await db.insert(guestSessions).values({
    eventId,
    guestId,
    tokenHash: hashToken(token),
    expiresAt,
  });
  setCookie(c, guestCookieName(slug), token, cookieOptions(slug));
}

export function clearGuestCookie(c: Context, slug: string) {
  deleteCookie(c, guestCookieName(slug), { path: "/" });
}

export async function legacyGuestKnown(eventId: string, guestId: string) {
  const [profile] = await db
    .select({ id: guestProfiles.id })
    .from(guestProfiles)
    .where(and(eq(guestProfiles.eventId, eventId), eq(guestProfiles.guestId, guestId)))
    .limit(1);
  if (profile) return true;
  const [item] = await db
    .select({ id: media.id })
    .from(media)
    .where(and(eq(media.eventId, eventId), eq(media.guestId, guestId)))
    .limit(1);
  return Boolean(item);
}

export async function checkInGuest(input: {
  c: Context;
  eventId: string;
  slug: string;
  displayName: string;
  legacyGuestId?: string;
}) {
  const cookieGuestId = await readGuestSession(input.c, input.eventId, input.slug);
  const legacyKnown = input.legacyGuestId
    ? await legacyGuestKnown(input.eventId, input.legacyGuestId)
    : false;
  const resolved = resolveGuestOnCheckIn({
    cookieGuestId,
    legacyGuestId: input.legacyGuestId,
    legacyKnown,
  });

  const now = new Date();
  await db
    .insert(guestProfiles)
    .values({
      eventId: input.eventId,
      guestId: resolved.guestId,
      displayName: input.displayName,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [guestProfiles.eventId, guestProfiles.guestId],
      set: { displayName: input.displayName, updatedAt: now },
    });

  if (!cookieGuestId || cookieGuestId !== resolved.guestId) {
    await issueGuestSession(input.c, input.eventId, input.slug, resolved.guestId);
  }

  const [profile] = await db
    .select({
      guestId: guestProfiles.guestId,
      displayName: guestProfiles.displayName,
      emailVerifiedAt: guestProfiles.emailVerifiedAt,
    })
    .from(guestProfiles)
    .where(
      and(eq(guestProfiles.eventId, input.eventId), eq(guestProfiles.guestId, resolved.guestId))
    )
    .limit(1);

  return {
    guestId: profile?.guestId ?? resolved.guestId,
    displayName: profile?.displayName ?? input.displayName,
    emailVerified: Boolean(profile?.emailVerifiedAt),
  };
}
