import type { Context, MiddlewareHandler } from "hono";
import { rateLimiter } from "hono-rate-limiter";
import { clientIp } from "./client-ip.js";
import { recordSystemLog } from "./system-log.js";
import { RATE_LIMIT_POLICY, skipGlobalRateLimit, uploadRateLimitKey } from "./rate-limit-policy.js";

function limiter(options: {
  limit: number;
  category: string;
  message: string;
  skip?: (c: Context) => boolean;
  key?: (c: Context) => string;
}): MiddlewareHandler {
  return rateLimiter({
    windowMs: RATE_LIMIT_POLICY.windowMs,
    limit: options.limit,
    standardHeaders: "draft-6",
    keyGenerator: (c) => options.key?.(c) ?? `${options.category}:${clientIp(c)}`,
    skip: (c) => {
      if (c.req.method === "OPTIONS") return true;
      return options.skip?.(c) ?? false;
    },
    handler: (c) => {
      const ip = clientIp(c);
      recordSystemLog({
        level: "warn",
        category: options.category,
        message: options.message,
        clientIp: ip,
        eventSlug: c.req.param("slug"),
        metadata: { path: c.req.path, limitPerMinute: options.limit },
      });
      return c.json({ error: options.message }, 429);
    },
  });
}

export const globalRateLimiter = limiter({
  limit: RATE_LIMIT_POLICY.globalPerIpPerMinute,
  category: "global_rate_limit",
  message: "Too many requests. Please wait a moment and try again.",
  skip: (c) => skipGlobalRateLimit(c.req.method, c.req.path),
});

export const authRateLimiter = limiter({
  limit: RATE_LIMIT_POLICY.authPerIpPerMinute,
  category: "auth_rate_limit",
  message: "Too many sign-in attempts. Please wait a moment and try again.",
});

export const unlockRateLimiter = limiter({
  limit: RATE_LIMIT_POLICY.unlockPerIpPerMinute,
  category: "unlock_rate_limit",
  message: "Too many gallery unlock attempts. Please wait a moment and try again.",
});

export const likeRateLimiter = limiter({
  limit: RATE_LIMIT_POLICY.likePerIpPerMinute,
  category: "like_rate_limit",
  message: "Too many like requests. Please wait a moment and try again.",
});

export const downloadRateLimiter = limiter({
  limit: RATE_LIMIT_POLICY.downloadPerIpPerMinute,
  category: "download_rate_limit",
  message: "Too many download requests. Please wait a moment and try again.",
});

export const uploadRateLimiter = limiter({
  limit: RATE_LIMIT_POLICY.uploadPerEventPerMinute,
  category: "upload_rate_limit",
  message: "Too many upload requests. Please wait a moment and try again.",
  skip: (c) => c.req.method !== "POST",
  key: (c) => uploadRateLimitKey(c.req.param("slug")),
});
