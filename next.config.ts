import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "standalone",
  // Never copy saved meeting notes into the build we ship.
  outputFileTracingExcludes: { "/api/notes": ["./notes/**"] },
  // Never write the page cache into the app folder: inside Nabeh.app it is signed and can be read-only.
  experimental: { isrFlushToDisk: false },
};

export default nextConfig;
