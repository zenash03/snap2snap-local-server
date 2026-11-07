import type { Context } from "hono";

export function scheduleBackground(c: Context, task: Promise<unknown>) {
  const tracked = task.catch((error) => {
    console.error("Background task failed", error);
  });

  try {
    const executionCtx = (
      c as Context & {
        executionCtx?: { waitUntil?: (promise: Promise<unknown>) => void };
      }
    ).executionCtx;

    if (executionCtx?.waitUntil) {
      executionCtx.waitUntil(tracked);
      return;
    }
  } catch {
    // Node does not provide a Workers ExecutionContext. Reading it throws.
  }

  void tracked;
}
