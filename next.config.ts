import type { NextConfig } from "next"

const backendApiOrigin =
  process.env.BACKEND_API_URL?.trim().replace(/\/+$/, "") ||
  (process.env.NODE_ENV === "development"
    ? "http://localhost:5000"
    : undefined)

const nextConfig: NextConfig = {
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
