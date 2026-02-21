import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@genesis/api", "@genesis/db", "@genesis/shared"],
};

export default nextConfig;
