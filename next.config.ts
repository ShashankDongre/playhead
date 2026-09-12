import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  logging: { incomingRequests: { ignore: [/\/api\/spotify\/callback/] } },
  async headers() {
    return ["/live", "/api/spotify/:path*"].map((source) => ({
      source,
      headers: [
        // Native form POSTs under no-referrer send Origin: null and fail CSRF checks.
        // Keep the local form's origin; API/OAuth redirects never forward referrers.
        {
          key: "Referrer-Policy",
          value: source === "/live" ? "same-origin" : "no-referrer",
        },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Cache-Control", value: "private, no-store" },
      ],
    }));
  },
  turbopack: { root: process.cwd() },
};

export default nextConfig;
