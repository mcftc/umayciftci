import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async redirects() {
    // Addresses of the first site (2025), still linked from messages and shares.
    return [
      { source: "/:locale(tr|en)/donate/umay", destination: "/:locale/gift", permanent: true },
      { source: "/:locale(tr|en)/donate/haytap", destination: "/:locale/paw-friends", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/(models|voice|covers|ml)/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=31536000" }],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          // Camera and microphone are for two game modes and are read on the device only.
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), payment=()" },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
