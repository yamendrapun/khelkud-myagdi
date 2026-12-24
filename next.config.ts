import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server build (.next/standalone), switched on by the Dockerfile.
  // Left off elsewhere so `next start` (Render) and Vercel build as usual.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  // No images.remotePatterns: event banners use a plain <img>, so the image optimizer never needs to
  // fetch from other sites, and nobody can use this server to process their images.
};

export default nextConfig;
