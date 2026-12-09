import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Event banners can be linked from any https image host for now.
  images: { remotePatterns: [{ protocol: "https", hostname: "**" }] },
};

export default nextConfig;
