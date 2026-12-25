import {
  assertMinNodeVersion,
} from "../../scripts/assert-node-version.mjs";

assertMinNodeVersion();

import type { NextConfig } from "next";

const apiProxyTarget =
  process.env.API_PROXY_TARGET ?? "http://127.0.0.1:4000";

const isDev = process.env.NODE_ENV !== "production";

/*
 * Content security policy. Photos, videos and uploads go to R2 (signed
 * URLs on several hosts), so media and connections allow any https host;
 * scripts and styles stay limited to this site and Google sign-in.
 * Local Docker serves storage over plain http, so dev also allows http:.
 */
const httpSources = isDev ? "https: http:" : "https:";
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://accounts.google.com`,
  "style-src 'self' 'unsafe-inline' https://accounts.google.com",
  `img-src 'self' data: blob: ${httpSources}`,
  `media-src 'self' data: blob: ${httpSources}`,
  `connect-src 'self' ${httpSources}${isDev ? " ws: wss:" : ""}`,
  "font-src 'self' data:",
  // Guest downloads open the API in a hidden frame, which redirects to storage.
  `frame-src 'self' ${httpSources}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https:",
  "frame-ancestors 'self'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Guests use the camera on event pages; nothing else is needed.
  {
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(self), geolocation=(), payment=(), usb=()",
  },
  // Google sign-in opens a popup that must be able to talk back.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  ...(isDev
    ? []
    : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  output: "standalone",
  // Share-preview images read their fonts and logo from disk.
  outputFileTracingIncludes: {
    "/opengraph-image": ["./assets/og/**/*"],
    "/e/[slug]/opengraph-image": ["./assets/og/**/*"],
  },
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async redirects() {
    return [
      {
        source: "/how-it-works",
        destination: "/for",
        permanent: false,
      },
      {
        source: "/for/weddings",
        destination: "/for/wedding",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/backend/:path*",
        destination: `${apiProxyTarget}/:path*`,
      },
    ];
  },
};

export default nextConfig;
