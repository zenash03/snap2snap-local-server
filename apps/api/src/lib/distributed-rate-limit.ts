import { sql, lt } from "drizzle-orm";
import { db } from "@app/shared/db";
import { rateLimitBuckets } from "@app/shared/schema";
import { rateLimitDecision } from "./guest-identity-rules.js";
import { recordSystemLog } from "./system-log.js";

const memory = new Map<string, { windowStart: number; hits: number }>();
let sharedUnavailable = false;

function isUndefinedTable(error: unknown) {
  const candidates = [error, (error as { cause?: unknown })?.cause];
  return candidates.some(
    (candidate) =>
      typeof candidate === "object" &&
      candidate !== null &&
      "code" in candidate &&
      (candidate as { code?: string }).code === "42P01"
  );
}

function consumeMemory(key: string, limit: number, windowMs: number) {
  const windowStart = Math.floor(Date.now() / windowMs) * windowMs;
  const current = memory.get(key);
  const hits =
    current && current.windowStart === windowStart ? current.hits + 1 : 1;
  memory.set(key, { windowStart, hits });
  return rateLimitDecision(hits, limit, windowMs);
}

export async function consumeSharedRateLimit(
  key: string,
  limit: number,
  windowMs = 60_000
) {
  if (sharedUnavailable) return consumeMemory(key, limit, windowMs);

  const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs);
  try {
    const [row] = await db
      .insert(rateLimitBuckets)
      .values({ bucketKey: key, windowStart, hits: 1 })
      .onConflictDoUpdate({
        target: [rateLimitBuckets.bucketKey, rateLimitBuckets.windowStart],
        set: { hits: sql`${rateLimitBuckets.hits} + 1` },
      })
      .returning({ hits: rateLimitBuckets.hits });

    if (row?.hits === 1 && Math.random() < 0.02) {
      const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
      void db
        .delete(rateLimitBuckets)
        .where(lt(rateLimitBuckets.windowStart, cutoff))
        .catch(() => undefined);
    }

    return rateLimitDecision(row?.hits ?? 1, limit, windowMs);
  } catch (error) {
    if (!isUndefinedTable(error)) throw error;
    sharedUnavailable = true;
    recordSystemLog({
      level: "warn",
      category: "rate_limit_store",
      message: "Shared rate-limit table is missing. This instance is using a local limiter until pnpm db:push.",
    });
    return consumeMemory(key, limit, windowMs);
  }
}

export function rejectIfLimited(
  decision: { allowed: boolean; retryAfterSeconds: number },
  setHeader: (name: string, value: string) => void
) {
  if (decision.allowed) return null;
  setHeader("Retry-After", String(decision.retryAfterSeconds));
  return {
    error: "Too many requests. Please wait a moment and try again.",
  };
}
