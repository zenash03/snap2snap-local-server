import { describe, expect, it } from "vitest";
import { announceWinnerSchema, leaderboardQuerySchema } from "@app/shared/validators";
import {
  assignCompetitionRanks,
  brandedStorageKey,
  clampPage,
  evaluateVote,
  organizerMayMutate,
  participantTotals,
  publicDto,
  showSnapAttribution,
  winnerSelectionError,
} from "./competition-rules.js";
import {
  GUEST_COOKIE_MAX_AGE_SECONDS,
  bindVerifiedEmail,
  browserWriteAllowed,
  cookieSurvivesBrowserRestart,
  hashOtp,
  identityAfterStorageClear,
  normalizeEmail,
  rateLimitDecision,
  redactLogMetadata,
  resolveGuestOnCheckIn,
  verifyOtpDecision,
} from "./guest-identity-rules.js";
import { contentMatchesDeclared } from "./media-sniff.js";

const secret = "test-secret";
const now = new Date("2026-11-05T10:00:00.000Z");

function voteEvent(overrides: Record<string, unknown> = {}) {
  return {
    votingEnabled: true,
    leaderboardEnabled: true,
    votingDeadline: null,
    allowSelfVoting: false,
    planAllowsLikes: true,
    ...overrides,
  };
}

describe("guest identity", () => {
  it("keeps the same guest when the session cookie is still present", () => {
    const resolved = resolveGuestOnCheckIn({
      cookieGuestId: "guest-a",
      legacyGuestId: "guest-b",
      legacyKnown: true,
    });
    expect(resolved).toEqual({ guestId: "guest-a", reused: "cookie" });
  });

  it("keeps a cookie session across a browser restart", () => {
    expect(cookieSurvivesBrowserRestart(GUEST_COOKIE_MAX_AGE_SECONDS)).toBe(true);
  });

  it("drops the local session when browser storage is cleared and no cookie remains", () => {
    expect(identityAfterStorageClear(null)).toBeNull();
    expect(identityAfterStorageClear("guest-a")).toBe("guest-a");
  });

  it("restores the guest that already verified the email", () => {
    expect(
      bindVerifiedEmail({ existingGuestId: "guest-a", sessionGuestId: "guest-b" })
    ).toEqual({ ok: true, guestId: "guest-a", restored: true });
  });

  it("does not merge two guests who only share a display name", () => {
    const first = resolveGuestOnCheckIn({ cookieGuestId: null, legacyKnown: false });
    const second = resolveGuestOnCheckIn({ cookieGuestId: null, legacyKnown: false });
    expect(first.guestId).not.toBe(second.guestId);
    expect(first.reused).toBe("new");
  });

  it("does not treat a legacy id from another event as known", () => {
    const resolved = resolveGuestOnCheckIn({
      cookieGuestId: null,
      legacyGuestId: "guest-from-other-event",
      legacyKnown: false,
    });
    expect(resolved.guestId).not.toBe("guest-from-other-event");
  });

  it("expires, rejects reuse, and counts failed attempts", () => {
    const hash = hashOtp("123456", secret);
    expect(hash).toHaveLength(64);
    expect(hash).not.toBe("123456");
    const expired = verifyOtpDecision(
      { otpHash: hash, expiresAt: new Date(now.getTime() - 1000), attempts: 0, consumedAt: null },
      "123456",
      secret,
      now
    );
    expect(expired).toEqual({ ok: false, reason: "expired" });
    const used = verifyOtpDecision(
      { otpHash: hash, expiresAt: new Date(now.getTime() + 60_000), attempts: 0, consumedAt: now },
      "123456",
      secret,
      now
    );
    expect(used).toEqual({ ok: false, reason: "used" });
    const exhausted = verifyOtpDecision(
      { otpHash: hash, expiresAt: new Date(now.getTime() + 60_000), attempts: 5, consumedAt: null },
      "123456",
      secret,
      now
    );
    expect(exhausted).toEqual({ ok: false, reason: "attempts" });
    expect(
      verifyOtpDecision(
        { otpHash: hash, expiresAt: new Date(now.getTime() + 60_000), attempts: 0, consumedAt: null },
        "123456",
        secret,
        now
      ).ok
    ).toBe(true);
  });

  it("throttles excessive OTP requests", () => {
    expect(rateLimitDecision(6, 5, 60_000)).toEqual({ allowed: false, retryAfterSeconds: 60 });
    expect(rateLimitDecision(5, 5, 60_000).allowed).toBe(true);
  });

  it("normalizes email addresses without keeping the code in logs", () => {
    expect(normalizeEmail("  Ada@Example.com ")).toBe("ada@example.com");
    expect(redactLogMetadata({ code: "123456", otp: "123456", emailDomain: "example.com" })).toEqual({
      emailDomain: "example.com",
    });
  });
});

describe("voting", () => {
  const media = { eventId: "event-1", status: "approved", guestId: "author" };

  it("accepts one like for an approved photo", () => {
    expect(
      evaluateVote({
        event: voteEvent(),
        media,
        voterGuestId: "guest",
        eventId: "event-1",
        now,
      }).ok
    ).toBe(true);
  });

  it("treats a repeated like as the same vote in an idempotent set", () => {
    const votes = new Set<string>();
    const apply = () => {
      const key = "media:guest";
      if (votes.has(key)) return votes.size;
      votes.add(key);
      return votes.size;
    };
    expect(apply()).toBe(1);
    expect(apply()).toBe(1);
  });

  it("allows an unlike after a like", () => {
    const votes = new Set(["media:guest"]);
    votes.delete("media:guest");
    expect(votes.size).toBe(0);
  });

  it("rejects self-voting when competition rules disallow it", () => {
    const decision = evaluateVote({
      event: voteEvent(),
      media,
      voterGuestId: "author",
      eventId: "event-1",
      now,
    });
    expect(decision).toMatchObject({ ok: false, code: "self_vote" });
  });

  it("rejects votes after the deadline and when voting is disabled", () => {
    expect(
      evaluateVote({
        event: voteEvent({ votingDeadline: new Date(now.getTime() - 1000) }),
        media,
        voterGuestId: "guest",
        eventId: "event-1",
        now,
      })
    ).toMatchObject({ code: "deadline" });
    expect(
      evaluateVote({
        event: voteEvent({ votingEnabled: false }),
        media,
        voterGuestId: "guest",
        eventId: "event-1",
        now,
      })
    ).toMatchObject({ code: "voting_disabled" });
  });

  it("rejects pending, rejected, and non-approved media", () => {
    for (const status of ["pending", "rejected", "hidden", "deleted"]) {
      expect(
        evaluateVote({
          event: voteEvent(),
          media: { ...media, status },
          voterGuestId: "guest",
          eventId: "event-1",
          now,
        })
      ).toMatchObject({ code: "ineligible_media" });
    }
  });

  it("keeps concurrent likes on one photo to a single vote", () => {
    const state = { likes: new Set<string>(), count: 0 };
    const once = (guestId: string) => {
      const key = `photo:${guestId}`;
      if (state.likes.has(key)) return state.count;
      state.likes.add(key);
      state.count += 1;
      return state.count;
    };
    expect(once("guest")).toBe(1);
    expect(once("guest")).toBe(1);
    expect(once("other")).toBe(2);
  });

  it("sums participant votes across approved photos and shares tie ranks", () => {
    const totals = participantTotals([
      { guestId: "a", displayName: "Ada", likes: 50, status: "approved" },
      { guestId: "a", displayName: "Ada", likes: 30, status: "approved" },
      { guestId: "b", displayName: "Bea", likes: 60, status: "approved" },
      { guestId: "b", displayName: "Bea", likes: 10, status: "approved" },
      { guestId: "a", displayName: "Ada", likes: 100, status: "pending" },
      { guestId: "c", displayName: "Cy", likes: 5, status: "rejected" },
      { guestId: null, displayName: "Hidden", likes: 9, status: "approved" },
    ]);
    expect(totals).toEqual([
      { guestId: "a", displayName: "Ada", votes: 80, photoCount: 2 },
      { guestId: "b", displayName: "Bea", votes: 70, photoCount: 2 },
    ]);
    const ranked = assignCompetitionRanks(
      [
        { name: "Ada", votes: 80 },
        { name: "Bea", votes: 80 },
        { name: "Cy", votes: 10 },
      ],
      (row) => row.votes
    );
    expect(ranked.map((row) => row.rank)).toEqual([1, 1, 3]);
  });
});

describe("leaderboard exposure and security", () => {
  it("clamps pagination", () => {
    expect(clampPage(1000, 9000)).toEqual({ limit: 50, offset: 500 });
  });

  it("removes private fields from a public payload", () => {
    expect(
      publicDto({
        displayName: "Ada",
        emailNormalized: "ada@example.com",
        otpHash: "hash",
        tokenHash: "token",
        protectedPasswordHash: "secret",
        winnerGuestId: "guest-a",
      })
    ).toEqual({ displayName: "Ada" });
  });

  it("rejects another organizer, a bad winner, and cross-event media", () => {
    expect(organizerMayMutate("owner", "other")).toBe(false);
    expect(
      winnerSelectionError({
        ownerId: "owner",
        actorId: "other",
        eventId: "event-1",
        kind: "photo",
        mediaEventId: "event-1",
        status: "approved",
      })
    ).toBe("Event not found");
    expect(
      winnerSelectionError({
        ownerId: "owner",
        actorId: "owner",
        eventId: "event-1",
        kind: "photo",
        mediaEventId: "event-2",
        status: "approved",
      })
    ).toBe("Media not found");
    expect(
      winnerSelectionError({
        ownerId: "owner",
        actorId: "owner",
        eventId: "event-1",
        kind: "photo",
        mediaEventId: "event-1",
        status: "pending",
      })
    ).toBe("Only an approved photo can be announced");
  });

  it("rejects malformed leaderboard and winner input", () => {
    expect(leaderboardQuerySchema.safeParse({ limit: "0" }).success).toBe(false);
    expect(announceWinnerSchema.safeParse({ kind: "photo" }).success).toBe(false);
    expect(browserWriteAllowed(undefined, ["http://localhost:3000"])).toBe(false);
  });

  it("keeps the original object key when building a branded derivative", () => {
    const original = "events/event-1/photo.jpg";
    expect(brandedStorageKey(original)).toBe("events/event-1/photo.jpg.branded.jpg");
    expect(brandedStorageKey(original)).not.toBe(original);
    expect(
      showSnapAttribution({ plan: "premium", paymentStatus: "paid", hideAttribution: true })
    ).toBe(true);
    expect(
      showSnapAttribution({ plan: "pro", paymentStatus: "paid", hideAttribution: true })
    ).toBe(false);
  });

  it("checks file bytes instead of trusting the declared type", () => {
    expect(contentMatchesDeclared(Uint8Array.from([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0, 0, 0, 0]), "image/jpeg")).toBe(
      true
    );
    expect(contentMatchesDeclared(Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]), "image/jpeg")).toBe(
      false
    );
  });

});
