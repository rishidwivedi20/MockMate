import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // unpdf ships a bundled pdf.js that should be loaded by Node directly, not bundled.
  serverExternalPackages: ['unpdf'],
};

export default nextConfig;
