import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    const apiBase =
      process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3001";

    return [
      {
        source: "/api/menu/:slug/qr.png",
        destination: `${apiBase}/api/menu/:slug/qr.png`,
      },
      // ✅ Upload proxy
      {
        source: "/api/upload",
        destination: `${apiBase}/api/upload`,
      },
      // ✅ Carteles QR+NFC: redirect fijo grabado en cada cartel físico.
      // El 302 lo emite Express (ver backend/routes/redirect.routes.js).
      {
        source: "/r/:codigo",
        destination: `${apiBase}/r/:codigo`,
      },
    ];
  },
};

export default nextConfig;
