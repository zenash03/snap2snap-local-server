/** Tuned for a shared venue NAT (~200 guests) plus basic abuse caps. */
export const RATE_LIMIT_POLICY = {
  windowMs: 60_000,
  globalPerIpPerMinute: 600,
  authPerIpPerMinute: 10,
  unlockPerIpPerMinute: 8,
  likePerIpPerMinute: 60,
  downloadPerIpPerMinute: 20,
  otpRequestPerIpPerMinute: 5,
  otpRequestPerEmailPer10Minutes: 3,
  otpVerifyPerIpPerMinute: 10,
  leaderboardPerIpPerMinute: 300,
  leaderboardPerEventPerMinute: 2000,
  publicEventPerIpPerMinute: 600,
  /** Presign + register = 2 POSTs per file. 800 ≈ 400 files/min for the whole event. */
  uploadPerEventPerMinute: 800,
} as const;

export function skipGlobalRateLimit(method: string, path: string) {
  if (method === "OPTIONS") return true;
  if (path === "/health" || path.startsWith("/webhooks")) return true;
  if (method === "GET" && path.startsWith("/e/")) return true;
  return false;
}

export function uploadRateLimitKey(slug: string | undefined) {
  return `upload_rate_limit:event:${slug || "unknown"}`;
}

export function venueUploadPosts(guestCount: number, filesPerGuest: number) {
  return guestCount * filesPerGuest * 2;
}

export function venueFitsUploadBudget(posts: number, eventLimitPerMinute: number) {
  return posts <= eventLimitPerMinute;
}
