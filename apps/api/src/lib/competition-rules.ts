export const APPROVED_MEDIA_STATUS = "approved";

export type VoteEventRules = {
  votingEnabled: boolean;
  leaderboardEnabled: boolean;
  votingDeadline: Date | null;
  allowSelfVoting: boolean;
  planAllowsLikes: boolean;
};

export type VoteMediaRules = {
  eventId: string;
  status: string;
  guestId: string | null;
};

export type VoteDecision =
  | { ok: true }
  | { ok: false; status: 403 | 400; error: string; code: string };

export function competitionModeEnabled(event: Pick<VoteEventRules, "votingEnabled" | "leaderboardEnabled" | "votingDeadline">) {
  return Boolean(event.votingEnabled || event.leaderboardEnabled || event.votingDeadline);
}

export function voteCountsVisible(event: {
  showVoteCounts: boolean;
  votingEnabled: boolean;
  leaderboardEnabled: boolean;
  votingDeadline: Date | null;
}) {
  if (!competitionModeEnabled(event)) return true;
  return event.showVoteCounts;
}

export function evaluateVote(input: {
  event: VoteEventRules;
  media: VoteMediaRules;
  voterGuestId: string;
  eventId: string;
  now: Date;
}): VoteDecision {
  if (input.media.eventId !== input.eventId) {
    return { ok: false, status: 400, error: "Media not found", code: "cross_event" };
  }
  if (!input.event.planAllowsLikes) {
    return {
      ok: false,
      status: 403,
      error: "Guest likes require a Premium or Pro plan",
      code: "plan",
    };
  }
  if (input.media.status !== APPROVED_MEDIA_STATUS) {
    return {
      ok: false,
      status: 403,
      error: "Only approved photos can receive votes",
      code: "ineligible_media",
    };
  }
  const competition = competitionModeEnabled(input.event);
  if (!input.event.votingEnabled && competition) {
    return {
      ok: false,
      status: 403,
      error: "Voting is turned off for this event",
      code: "voting_disabled",
    };
  }
  if (
    input.event.votingEnabled &&
    input.event.votingDeadline &&
    input.now.getTime() > input.event.votingDeadline.getTime()
  ) {
    return {
      ok: false,
      status: 403,
      error: "Voting has ended for this event",
      code: "deadline",
    };
  }
  if (
    input.event.votingEnabled &&
    !input.event.allowSelfVoting &&
    input.media.guestId &&
    input.media.guestId === input.voterGuestId
  ) {
    return {
      ok: false,
      status: 403,
      error: "You cannot vote for your own photo in this event",
      code: "self_vote",
    };
  }
  return { ok: true };
}

export type RankedRow<T> = T & { rank: number };

/** Ties share a rank. The next distinct score skips ahead (1, 2, 2, 4). */
export function assignCompetitionRanks<T>(
  rows: T[],
  score: (row: T) => number
): RankedRow<T>[] {
  let lastScore: number | null = null;
  let lastRank = 0;
  return rows.map((row, index) => {
    const value = score(row);
    const rank = lastScore !== null && value === lastScore ? lastRank : index + 1;
    lastScore = value;
    lastRank = rank;
    return { ...row, rank };
  });
}

export type ParticipantPhoto = {
  guestId: string | null;
  displayName: string | null;
  likes: number;
  status: string;
};

export function participantTotals(photos: ParticipantPhoto[]) {
  const totals = new Map<
    string,
    { guestId: string; displayName: string; votes: number; photoCount: number }
  >();
  for (const photo of photos) {
    if (photo.status !== APPROVED_MEDIA_STATUS || !photo.guestId) continue;
    const current = totals.get(photo.guestId) ?? {
      guestId: photo.guestId,
      displayName: photo.displayName?.trim() || "Guest",
      votes: 0,
      photoCount: 0,
    };
    current.votes += photo.likes;
    current.photoCount += 1;
    if (photo.displayName?.trim()) current.displayName = photo.displayName.trim();
    totals.set(photo.guestId, current);
  }
  return [...totals.values()].sort((a, b) => b.votes - a.votes || a.displayName.localeCompare(b.displayName));
}

export function clampPage(limit: number, offset: number, maxLimit = 50, maxOffset = 500) {
  const safeLimit = Number.isFinite(limit) ? Math.min(maxLimit, Math.max(1, Math.floor(limit))) : 20;
  const safeOffset = Number.isFinite(offset) ? Math.min(maxOffset, Math.max(0, Math.floor(offset))) : 0;
  return { limit: safeLimit, offset: safeOffset };
}

export function showSnapAttribution(input: {
  plan: string;
  paymentStatus: string;
  hideAttribution: boolean;
}) {
  const entitled = input.plan === "pro" && input.paymentStatus === "paid";
  return !(entitled && input.hideAttribution);
}

export function brandedStorageKey(storageKey: string) {
  return `${storageKey}.branded.jpg`;
}

export function organizerMayMutate(ownerId: string, actorId: string) {
  return ownerId === actorId;
}

export function winnerSelectionError(input: {
  ownerId: string;
  actorId: string;
  mediaEventId?: string | null;
  eventId: string;
  status?: string | null;
  kind: "photo" | "participant";
  approvedPhotoCount?: number;
}) {
  if (!organizerMayMutate(input.ownerId, input.actorId)) {
    return "Event not found";
  }
  if (input.kind === "photo") {
    if (!input.mediaEventId || input.mediaEventId !== input.eventId) return "Media not found";
    if (input.status !== APPROVED_MEDIA_STATUS) return "Only an approved photo can be announced";
  }
  if (input.kind === "participant" && (input.approvedPhotoCount ?? 0) < 1) {
    return "That guest has no approved photos in this event";
  }
  return null;
}

const PUBLIC_FORBIDDEN = [
  "protectedPasswordHash",
  "winnerGuestId",
  "emailNormalized",
  "otpHash",
  "tokenHash",
  "password",
  "passwordHash",
] as const;

export function publicDto<T extends Record<string, unknown>>(row: T) {
  const copy: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if ((PUBLIC_FORBIDDEN as readonly string[]).includes(key)) continue;
    copy[key] = value;
  }
  return copy;
}

export function assertNoPrivateFields(row: Record<string, unknown>) {
  return PUBLIC_FORBIDDEN.filter((key) => key in row);
}
