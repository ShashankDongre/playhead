import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  logging: { incomingRequests: { ignore: [/\/api\/spotify\/callback/] } },
  async headers() {
    return ["/live", "/api/spotify/:path*"].map((source) => ({
      source,
      headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Cache-Control", value: "private, no-store" },
      ],
    }));
  },
  turbopack: { root: process.cwd() },
};

export default nextConfig;
