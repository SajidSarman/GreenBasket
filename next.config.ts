import type { NextConfig } from "next"

const backendApiOrigin =
  process.env.BACKEND_API_URL?.trim().replace(/\/+$/, "") ||
  (process.env.NODE_ENV === "development"
    ? "http://localhost:5000"
    : undefined)

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/photo-1610832958506-aa56368176cf",
        search: "?auto=format&fit=crop&w=1200&h=1200&q=85",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/photo-1591586116988-62fe65164f8d",
        search: "?auto=format&fit=crop&w=1200&h=1200&q=85",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/photo-1628102491629-778571d893a3",
        search: "?auto=format&fit=crop&w=1200&h=1200&q=85",
      },
    ],
  },
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    globalNotFound: true,
  },
  async rewrites() {
    if (!backendApiOrigin) return []

    return [
      {
        source: "/api/v1/:path*",
        destination: `${backendApiOrigin}/api/v1/:path*`,
      },
    ]
  },
}

export default nextConfig
