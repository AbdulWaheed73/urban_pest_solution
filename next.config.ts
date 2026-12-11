import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const nextConfig: NextConfig = {
  // www → apex (canonical host), as the previous Vercel setup did.
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.urbanpestsolution.com" }],
        destination: "https://urbanpestsolution.com/:path*",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;

// Makes Cloudflare bindings (D1, R2, KV, Queues) available during `next dev`
// through Wrangler's local emulation. No effect in production builds.
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
initOpenNextCloudflareForDev();
