import type { NextConfig } from "next";

// Static export: `next build` writes plain HTML/JS/CSS to out/, which Cloudflare Pages
// serves without running any Worker. No API routes, middleware or server actions.
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
