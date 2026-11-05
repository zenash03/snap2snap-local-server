import { describe, expect, it } from "vitest";
import { sign } from "hono/jwt";
import {
  evaluateUploadQuota,
  isEventMediaKey,
  mediaKeyPrefix,
  verifyUploadGrant,
} from "./guest-upload-rules.js";

const secret = "unit-test-jwt-secret-value";

describe("media keys", () => {
  it("only accepts keys under the event prefix", () => {
    const eventId = "11111111-1111-4111-8111-111111111111";
    expect(isEventMediaKey(eventId, `${mediaKeyPrefix(eventId)}file.jpg`)).toBe(true);
    expect(isEventMediaKey(eventId, `events/other/media/file.jpg`)).toBe(false);
    expect(isEventMediaKey(eventId, "file.jpg")).toBe(false);
  });
});

describe("evaluateUploadQuota", () => {
  it("rejects when the event is full", () => {
    const result = evaluateUploadQuota({
      mediaCount: 100,
      maxMediaCount: 100,
      povActive: false,
      guestCount: 0,
      povMaxPerGuest: 0,
    });
    expect(result).toEqual({
      ok: false,
      message: "Upload limit reached for this event",
    });
  });

  it("requires a guest id in POV mode", () => {
    const result = evaluateUploadQuota({
      mediaCount: 1,
      maxMediaCount: 100,
      povActive: true,
      guestCount: 0,
      povMaxPerGuest: 3,
    });
    expect(result.ok).toBe(false);
  });

  it("rejects a guest who already used every POV shot", () => {
    const result = evaluateUploadQuota({
      mediaCount: 1,
      maxMediaCount: 100,
      povActive: true,
      guestId: "guest-1",
      guestCount: 3,
      povMaxPerGuest: 3,
    });
    expect(result).toEqual({
      ok: false,
      message: "You have used all your shots for this event",
    });
  });

  it("accepts a normal upload under the caps", () => {
    expect(
      evaluateUploadQuota({
        mediaCount: 2,
        maxMediaCount: 100,
        povActive: true,
        guestId: "guest-1",
        guestCount: 1,
        povMaxPerGuest: 3,
      })
    ).toEqual({ ok: true });
  });
});

describe("verifyUploadGrant", () => {
  const event = { id: "evt-1", slug: "wedding" };
  const expected = {
    key: "events/evt-1/media/a.jpg",
    contentType: "image/jpeg",
    fileSize: 1200,
  };

  it("accepts a matching token", async () => {
    const token = await sign(
      {
        ...expected,
        sub: event.id,
        slug: event.slug,
        scope: "upload",
        exp: Math.floor(Date.now() / 1000) + 60,
      },
      secret
    );
    await expect(verifyUploadGrant(token, event, expected, secret)).resolves.toBe(true);
  });

  it("rejects a token for a different key or event", async () => {
    const token = await sign(
      {
        ...expected,
        key: "events/evt-1/media/b.jpg",
        sub: event.id,
        slug: event.slug,
        scope: "upload",
        exp: Math.floor(Date.now() / 1000) + 60,
      },
      secret
    );
    await expect(verifyUploadGrant(token, event, expected, secret)).resolves.toBe(false);
  });

  it("rejects garbage", async () => {
    await expect(verifyUploadGrant("not-a-jwt", event, expected, secret)).resolves.toBe(
      false
    );
  });
});
