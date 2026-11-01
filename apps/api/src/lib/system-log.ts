import { db } from "@app/shared/db";
import { systemLogs, type SystemLogLevel } from "@app/shared/schema";

export type SystemLogInput = {
  level: SystemLogLevel;
  category: string;
  message: string;
  metadata?: Record<string, unknown>;
  eventSlug?: string | null;
  clientIp?: string | null;
};

/** Persist a log row without blocking the request path on failure. */
export function recordSystemLog(input: SystemLogInput) {
  const row = {
    level: input.level,
    category: input.category.slice(0, 80),
    message: input.message.slice(0, 2000),
    metadata: input.metadata ? JSON.stringify(input.metadata).slice(0, 8000) : null,
    eventSlug: input.eventSlug?.slice(0, 120) ?? null,
    clientIp: input.clientIp?.slice(0, 64) ?? null,
  };

  void db
    .insert(systemLogs)
    .values(row)
    .catch((err) => {
      console.error("[system_log] failed to persist", err, row);
    });
}
