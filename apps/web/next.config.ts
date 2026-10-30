import {
  assertMinNodeVersion,
} from "../../scripts/assert-node-version.mjs";

assertMinNodeVersion();

import type { NextConfig } from "next";

const apiProxyTarget =
  process.env.API_PROXY_TARGET ?? "http://127.0.0.1:4000";

const nextConfig: NextConfig = {
  output: "standalone",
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
