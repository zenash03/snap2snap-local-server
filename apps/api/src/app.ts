import "./load-env.js";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { authRoutes } from "./routes/auth.js";
import {
  eventRoutes,
  publicEventRoutes,
  publicMediaUploadRoutes,
} from "./routes/event.js";
import { qrRoutes } from "./routes/qr.js";
import { googleAuthRoutes } from "./routes/google-auth.js";
import { billingRoutes } from "./routes/billing.js";
import { whopWebhookRoutes } from "./routes/whop-webhook.js";
import { dashboardRoutes } from "./routes/dashboard.js";
import { publicRoutes } from "./routes/public.js";
import { adminRoutes } from "./routes/admin.js";
import { clientIp } from "./lib/client-ip.js";
import { recordSystemLog } from "./lib/system-log.js";
import {
  authRateLimiter,
  downloadRateLimiter,
  globalRateLimiter,
  likeRateLimiter,
  unlockRateLimiter,
  uploadRateLimiter,
} from "./lib/rate-limit.js";

function corsOrigin() {
  const allowed = (process.env.CORS_ORIGIN ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  return (origin: string) => {
    if (allowed.length === 0) return origin || "*";
    if (!origin) return allowed[0];
    return allowed.includes(origin) ? origin : "";
  };
}

const app = new Hono();

app.use(
  "*",
  cors({
    origin: corsOrigin(),
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization", "X-Gallery-Token"],
    maxAge: 86400,
  })
);

app.use("*", globalRateLimiter);

app.onError((err, c) => {
  console.error(err);
  recordSystemLog({
    level: "error",
    category: "api_unhandled",
    message: err instanceof Error ? err.message : "Internal server error",
    clientIp: clientIp(c),
    metadata: { path: c.req.path, method: c.req.method },
  });
  return c.json(
    { error: err instanceof Error ? err.message : "Internal server error" },
    500
  );
});

app.get("/health", (c) => c.json({ ok: true }));
app.use("/auth/login", authRateLimiter);
app.use("/auth/register", authRateLimiter);
app.use("/auth/google", authRateLimiter);
app.route("/auth", authRoutes);
app.route("/auth", googleAuthRoutes);
app.route("/events", eventRoutes);
app.route("/qr", qrRoutes);
app.route("/billing", billingRoutes);
app.route("/webhooks", whopWebhookRoutes);
app.route("/dashboard", dashboardRoutes);
app.route("/public", publicRoutes);
app.route("/admin", adminRoutes);

app.route(
  "/e",
  new Hono()
    .use("/:slug/upload-url", uploadRateLimiter)
    .use("/:slug/media", uploadRateLimiter)
    .use("/:slug/unlock", unlockRateLimiter)
    .use("/:slug/media/:id/like", likeRateLimiter)
    .use("/:slug/media/:id/download", downloadRateLimiter)
    .use("/:slug/media/:id/file", downloadRateLimiter)
    .route("/", publicEventRoutes)
    .route("/", publicMediaUploadRoutes)
);

export default app;
