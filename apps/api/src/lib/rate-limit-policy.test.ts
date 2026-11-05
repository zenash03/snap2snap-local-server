import { describe, expect, it } from "vitest";
import {
  RATE_LIMIT_POLICY,
  skipGlobalRateLimit,
  uploadRateLimitKey,
  venueFitsUploadBudget,
  venueUploadPosts,
} from "./rate-limit-policy.js";

describe("skipGlobalRateLimit", () => {
  it("skips health, webhooks, CORS preflight, and public gallery reads", () => {
    expect(skipGlobalRateLimit("GET", "/health")).toBe(true);
    expect(skipGlobalRateLimit("POST", "/webhooks/whop")).toBe(true);
    expect(skipGlobalRateLimit("OPTIONS", "/auth/login")).toBe(true);
    expect(skipGlobalRateLimit("GET", "/e/wedding/media")).toBe(true);
  });

  it("still counts costly public writes and auth", () => {
    expect(skipGlobalRateLimit("POST", "/e/wedding/upload-url")).toBe(false);
    expect(skipGlobalRateLimit("POST", "/auth/login")).toBe(false);
    expect(skipGlobalRateLimit("GET", "/events")).toBe(false);
  });
});

describe("venue load backtest", () => {
  it("lets 200 guests each upload one file in a minute without hitting the event cap", () => {
    const posts = venueUploadPosts(200, 1);
    expect(posts).toBe(400);
    expect(
      venueFitsUploadBudget(posts, RATE_LIMIT_POLICY.uploadPerEventPerMinute)
    ).toBe(true);
  });

  it("fails the backtest if everyone tries to upload more than the event budget", () => {
    const posts = venueUploadPosts(200, 5);
    expect(posts).toBe(2000);
    expect(
      venueFitsUploadBudget(posts, RATE_LIMIT_POLICY.uploadPerEventPerMinute)
    ).toBe(false);
  });

  it("scopes upload limits to the event, not the venue Wi-Fi IP", () => {
    expect(uploadRateLimitKey("wedding")).toBe("upload_rate_limit:event:wedding");
    expect(uploadRateLimitKey("wedding")).not.toContain("ip");
  });
});
