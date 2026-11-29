import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  async redirects() {
    // Former module routes (Phase 1 placeholders) now live in the cookbook.
    return [
      { source: "/cookbook", destination: "/recipes", permanent: false },
      { source: "/studio", destination: "/recipes/edit", permanent: false },
    ];
  },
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
