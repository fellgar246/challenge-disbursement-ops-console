import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@disbursement-ops/shared'],
  output: 'standalone',
};

export default nextConfig;
