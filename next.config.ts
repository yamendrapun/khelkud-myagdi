import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server build (.next/standalone), switched on by the Dockerfile.
  // Left off elsewhere so `next start` (Render) and Vercel build as usual.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  // Event banners can be linked from any https image host for now.
  images: { remotePatterns: [{ protocol: "https", hostname: "**" }] },
};

export default nextConfig;
