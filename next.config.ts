import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // dev only: lets phones/other PCs on the LAN load the client JS (otherwise the page never hydrates)
  allowedDevOrigins: ["192.168.1.*"],
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
