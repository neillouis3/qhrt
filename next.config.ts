import path from 'path';
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Let other devices on the LAN load /_next assets during `next dev`.
  allowedDevOrigins: ['10.0.0.99', '10.0.0.75'],
  turbopack: {
    root: path.join(__dirname),
  },
  async redirects() {
    return [
      { source: '/auth', destination: '/login', permanent: true },
      { source: '/auth/login', destination: '/login', permanent: true },
      { source: '/auth/signup', destination: '/signup', permanent: true },
      { source: '/readiness', destination: '/signup', permanent: false },
      { source: '/readiness/:path*', destination: '/signup', permanent: false },
      { source: '/starting-point', destination: '/home', permanent: false },
    ];
  },
  async headers() {
    return [
      {
        // Apply to every route, including API routes.
        source: "/:path*",
        headers: [
          // Same-origin only: the admin Site content preview frames the public pages.
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "X-DNS-Prefetch-Control", value: "on" },
        ],
      },
      {
        source: "/unavailable",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

export default nextConfig;
