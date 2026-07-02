import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  typescript: {
    // Fail build on type errors in production
    ignoreBuildErrors: false,
  },
  eslint: {
    // Fail build on ESLint errors in production
    ignoreDuringBuilds: false,
  },
  // Enable WebAssembly support for Stellar SDK
  webpack: (config) => {
    config.experiments = {
      ...config.experiments,
      asyncWebAssembly: true,
    };
    return config;
  },
};

export default nextConfig;
