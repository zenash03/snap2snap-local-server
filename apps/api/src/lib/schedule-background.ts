import type { Context } from "hono";

export function scheduleBackground(c: Context, task: Promise<unknown>) {
  const executionCtx = (
    c as Context & {
      executionCtx?: { waitUntil?: (promise: Promise<unknown>) => void };
    }
  ).executionCtx;

  if (executionCtx?.waitUntil) {
    executionCtx.waitUntil(task);
    return;
  }

  void task;
}
