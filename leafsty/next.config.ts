import type { NextConfig } from "next";

const buildId =
  process.env.DEPLOY_ID ||
  process.env.COMMIT_REF ||
  process.env.VERCEL_GIT_COMMIT_SHA ||
  `build-${Date.now()}`;

const nextConfig: NextConfig = {
  compress: true,
  images: {
    unoptimized: true,
  },
  env: {
    NEXT_PUBLIC_BUILD_ID: buildId,
  },
  async redirects() {
    return [
      {
        source: "/invite/:code",
        destination: "/?invite=:code",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;