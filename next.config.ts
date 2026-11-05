import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  env: {
    // Which build this is, stamped once so the page and /api/version agree
    // (components/ui/UpdateBanner.tsx). Unset, every build was "null" and an
    // open tab was never told a newer version was live.
    APP_BUILD:
      process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || new Date().toISOString(),
  },
};

export default nextConfig;
