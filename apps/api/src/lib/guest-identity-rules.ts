import { createHmac, timingSafeEqual } from "node:crypto";

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const GUEST_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 400;

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase().normalize("NFKC");
}

export function hashOtp(code: string, secret: string) {
  return createHmac("sha256", secret).update(code).digest("hex");
}

export function otpMatches(code: string, hash: string, secret: string) {
  const candidate = hashOtp(code, secret);
  const left = Buffer.from(candidate);
  const right = Buffer.from(hash);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export type StoredOtp = {
  otpHash: string;
  expiresAt: Date;
  attempts: number;
  consumedAt: Date | null;
};

export function verifyOtpDecision(
  row: StoredOtp | null,
  code: string,
  secret: string,
  now: Date
) {
  const dummy = hashOtp("000000", secret);
  const match = otpMatches(code, row?.otpHash ?? dummy, secret);
  if (!row) return { ok: false as const, reason: "missing" as const };
  if (row.consumedAt) return { ok: false as const, reason: "used" as const };
  if (now.getTime() > row.expiresAt.getTime()) {
    return { ok: false as const, reason: "expired" as const };
  }
  if (row.attempts >= OTP_MAX_ATTEMPTS) {
    return { ok: false as const, reason: "attempts" as const };
  }
  if (!match) return { ok: false as const, reason: "mismatch" as const };
  return { ok: true as const };
}

export function resolveGuestOnCheckIn(input: {
  cookieGuestId: string | null;
  legacyGuestId?: string | null;
  legacyKnown: boolean;
}) {
  if (input.cookieGuestId) {
    return { guestId: input.cookieGuestId, reused: "cookie" as const };
  }
  if (input.legacyGuestId && input.legacyKnown) {
    return { guestId: input.legacyGuestId, reused: "legacy" as const };
  }
  return { guestId: crypto.randomUUID(), reused: "new" as const };
}

export function bindVerifiedEmail(input: {
  existingGuestId: string | null;
  sessionGuestId: string | null;
}) {
  if (input.existingGuestId) {
    return { ok: true as const, guestId: input.existingGuestId, restored: true };
  }
  if (!input.sessionGuestId) {
    return {
      ok: false as const,
      error: "Enter your name on this event before protecting an email address.",
    };
  }
  return { ok: true as const, guestId: input.sessionGuestId, restored: false };
}

export function guestCookieName(slug: string) {
  const safe = slug.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48);
  return `s2s_g_${safe || "event"}`;
}

export function cookieSurvivesBrowserRestart(maxAgeSeconds: number) {
  return maxAgeSeconds > 0;
}

export function identityAfterStorageClear(cookieGuestId: string | null) {
  return cookieGuestId;
}

export function browserWriteAllowed(origin: string | undefined, allowedOrigins: string[]) {
  if (!origin) return false;
  if (allowedOrigins.length === 0) return true;
  return allowedOrigins.includes(origin);
}

export function rateLimitDecision(hitsAfterIncrement: number, limit: number, windowMs: number) {
  if (hitsAfterIncrement > limit) {
    return {
      allowed: false as const,
      retryAfterSeconds: Math.max(1, Math.ceil(windowMs / 1000)),
    };
  }
  return { allowed: true as const, retryAfterSeconds: 0 };
}

const REDACTED_KEYS = [
  "password",
  "otp",
  "code",
  "token",
  "authorization",
  "cookie",
  "signedurl",
  "otpHash",
  "tokenHash",
];

export function redactLogMetadata(input: Record<string, unknown>) {
  const output: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    const normalized = key.toLowerCase();
    if (REDACTED_KEYS.some((blocked) => normalized.includes(blocked.toLowerCase()))) {
      continue;
    }
    output[key] = value;
  }
  return output;
}
