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
import { rateLimiter } from "hono-rate-limiter";
import { billingRoutes } from "./routes/billing.js";
import { whopWebhookRoutes } from "./routes/whop-webhook.js";
import { dashboardRoutes } from "./routes/dashboard.js";
import { publicRoutes } from "./routes/public.js";
import { adminRoutes } from "./routes/admin.js";
import { clientIp } from "./lib/client-ip.js";
import { recordSystemLog } from "./lib/system-log.js";

/** Two POSTs per file (presign + register). 60/min ≈ 30 files/min per client IP. */
const GUEST_UPLOAD_POSTS_PER_MINUTE = 60;

const uploadRateLimiter = rateLimiter({
  windowMs: 60 * 1000,
  limit: GUEST_UPLOAD_POSTS_PER_MINUTE,
  standardHeaders: "draft-6",
  keyGenerator: (c) => `guest-upload:${clientIp(c)}`,
  skip: (c) => c.req.method !== "POST",
  handler: (c) => {
    const ip = clientIp(c);
    const slug = c.req.param("slug");
    const path = c.req.path;

    recordSystemLog({
      level: "warn",
      category: "upload_rate_limit",
      message: "Guest upload API rate limit exceeded",
      clientIp: ip,
      eventSlug: slug,
      metadata: { path, limitPerMinute: GUEST_UPLOAD_POSTS_PER_MINUTE },
    });
    console.warn("[upload_rate_limit]", { ip, slug, path });

    return c.json(
      { error: "Too many upload requests. Please wait a moment and try again." },
      429
    );
  },
});

function corsOrigin() {
  return (origin: string) => origin || "*";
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
    .route("/", publicEventRoutes)
    .route("/", publicMediaUploadRoutes)
);

export default app;
