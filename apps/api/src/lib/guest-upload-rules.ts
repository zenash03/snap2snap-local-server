import { verify as jwtVerify } from "hono/jwt";

export class GuestUploadRejectedError extends Error {
  status: 400 | 403;

  constructor(message: string, status: 400 | 403 = 400) {
    super(message);
    this.status = status;
  }
}

export type UploadGrant = {
  key: string;
  contentType: string;
  fileSize: number;
};

export function mediaKeyPrefix(eventId: string) {
  return `events/${eventId}/media/`;
}

export function isEventMediaKey(eventId: string, key: string) {
  return key.startsWith(mediaKeyPrefix(eventId));
}

export async function verifyUploadGrant(
  token: string,
  event: { id: string; slug: string },
  expected: UploadGrant,
  secret: string
): Promise<boolean> {
  try {
    const payload = await jwtVerify(token, secret, "HS256");
    return (
      payload.scope === "upload" &&
      payload.sub === event.id &&
      payload.slug === event.slug &&
      payload.key === expected.key &&
      payload.contentType === expected.contentType &&
      payload.fileSize === expected.fileSize
    );
  } catch {
    return false;
  }
}

export function evaluateUploadQuota(input: {
  mediaCount: number;
  maxMediaCount: number;
  povActive: boolean;
  guestId?: string;
  guestCount: number;
  povMaxPerGuest: number;
}): { ok: true } | { ok: false; message: string } {
  if (input.mediaCount >= input.maxMediaCount) {
    return { ok: false, message: "Upload limit reached for this event" };
  }

  if (!input.povActive) return { ok: true };

  if (!input.guestId) {
    return { ok: false, message: "Guest identity is required for POV uploads" };
  }

  if (input.guestCount >= input.povMaxPerGuest) {
    return { ok: false, message: "You have used all your shots for this event" };
  }

  return { ok: true };
}
