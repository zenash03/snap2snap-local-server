import { Hono } from "hono";
import type { Context } from "hono";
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

function clientIp(c: Context) {
  const forwarded = c.req.header("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() ?? "unknown";
  }
  return c.req.header("x-real-ip") ?? "unknown";
}

const uploadRateLimiter = rateLimiter({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: "draft-6",
  keyGenerator: clientIp,
  skip: (c) => c.req.method !== "POST",
});

function originFromEnvUrl(value: string | undefined) {
  const raw = value?.trim();
  if (!raw) return null;

  try {
    return new URL(raw).origin;
  } catch {
    return raw.replace(/\/$/, "") || null;
  }
}

function allowedCorsOrigins() {
  const fromList = (process.env.CORS_ORIGIN ?? "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean);

  const fromUrls = [
    originFromEnvUrl(process.env.WEB_APP_URL),
    originFromEnvUrl(process.env.BASE_WEB_URL),
  ].filter((origin): origin is string => Boolean(origin));

  return [...new Set([...fromList, ...fromUrls])];
}

function corsOrigin() {
  const origins = allowedCorsOrigins();
  if (origins.length === 0 || origins.includes("*")) {
    return "*";
  }

  return (origin: string) => (origins.includes(origin) ? origin : null);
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

app.get("/health", (c) => c.json({ ok: true }));
app.route("/auth", authRoutes);
app.route("/auth", googleAuthRoutes);
app.route("/events", eventRoutes);
app.route("/qr", qrRoutes);
app.route("/billing", billingRoutes);
app.route("/webhooks", whopWebhookRoutes);
app.route("/dashboard", dashboardRoutes);
app.route("/public", publicRoutes);

app.route(
  "/e",
  new Hono()
    .use("/:slug/upload-url", uploadRateLimiter)
    .use("/:slug/media", uploadRateLimiter)
    .route("/", publicEventRoutes)
    .route("/", publicMediaUploadRoutes)
);

export default app;
