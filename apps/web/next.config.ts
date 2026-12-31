import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@superapp/core', '@superapp/db', '@superapp/mcp'],
};

export default nextConfig;
