import "./load-env.js";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { bodyLimit } from "hono/body-limit";
import { secureHeaders } from "hono/secure-headers";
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
import { themeRoutes } from "./routes/themes.js";
import { adminThemeRoutes } from "./routes/admin-themes.js";
import { guestIdentityRoutes } from "./routes/guest-identity.js";
import {
  organizerLeaderboardRoutes,
  publicLeaderboardRoutes,
} from "./routes/leaderboard.js";
import { clientIp } from "./lib/client-ip.js";
import { recordSystemLog } from "./lib/system-log.js";
import {
  authRateLimiter,
  downloadRateLimiter,
  globalRateLimiter,
  leaderboardRateLimiter,
  likeRateLimiter,
  otpRequestRateLimiter,
  otpVerifyRateLimiter,
  publicReadRateLimiter,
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
    allowHeaders: ["Content-Type", "Authorization", "X-Gallery-Token", "X-Snap-Request"],
    credentials: true,
    maxAge: 86400,
  })
);

const tooLarge = (c: { json: (body: unknown, status: number) => Response }) =>
  c.json({ error: "Request body is too large" }, 413);

// Standard browser protections. QR images and media are loaded by the
// web app from another origin, so resources may be read cross-origin.
app.use(
  "*",
  secureHeaders({
    crossOriginResourcePolicy: "cross-origin",
    // Guest downloads load an API URL in a hidden frame from the web app's
    // origin; a JSON API has nothing to protect from framing.
    xFrameOptions: false,
    crossOriginOpenerPolicy: "same-origin-allow-popups",
    referrerPolicy: "strict-origin-when-cross-origin",
  })
);
app.use("/auth/*", bodyLimit({ maxSize: 64 * 1024, onError: tooLarge }));
app.use("/events/*", bodyLimit({ maxSize: 256 * 1024, onError: tooLarge }));
app.use("/e/*", bodyLimit({ maxSize: 256 * 1024, onError: tooLarge }));
app.use("/admin/themes/assets", bodyLimit({ maxSize: 5 * 1024 * 1024 + 1024, onError: tooLarge }));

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
app.route("/events", organizerLeaderboardRoutes);
app.route("/qr", qrRoutes);
app.route("/billing", billingRoutes);
app.route("/webhooks", whopWebhookRoutes);
app.route("/dashboard", dashboardRoutes);
app.route("/public", publicRoutes);
app.route("/admin/themes", adminThemeRoutes);
app.route("/admin", adminRoutes);
app.route("/themes", themeRoutes);

app.route(
  "/e",
  new Hono()
    .use("/:slug/upload-url", uploadRateLimiter)
    .use("/:slug/media", uploadRateLimiter)
    .use("/:slug/unlock", unlockRateLimiter)
    .use("/:slug/media/:id/like", likeRateLimiter)
    .use("/:slug/media/:id/download", downloadRateLimiter)
    .use("/:slug/media/:id/file", downloadRateLimiter)
    .use("/:slug/media/:id/branded", downloadRateLimiter)
    .use("/:slug/guest/recovery/request", otpRequestRateLimiter)
    .use("/:slug/guest/recovery/verify", otpVerifyRateLimiter)
    .use("/:slug/leaderboard/*", leaderboardRateLimiter)
    .use("*", publicReadRateLimiter)
    .route("/", publicEventRoutes)
    .route("/", publicMediaUploadRoutes)
    .route("/", guestIdentityRoutes)
    .route("/", publicLeaderboardRoutes)
);

export default app;
