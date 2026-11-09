import type { Context } from "hono";

export function scheduleBackground(_c: Context, task: Promise<unknown>) {
  // Node has no Workers ExecutionContext. Reading c.executionCtx throws
  // "This context has no ExecutionContext" and was failing the upload response.
  void task.catch((error) => {
    console.error("Background task failed", error);
  });
}
