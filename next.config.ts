import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pg", "googleapis"],
  async rewrites() {
    return [
      { source: "/mcp", destination: "/api/mcp" },
      { source: "/register", destination: "/api/oauth/register" },
      { source: "/authorize", destination: "/api/oauth/authorize" },
      { source: "/token", destination: "/api/oauth/token" },
    ];
  },
};

export default nextConfig;
