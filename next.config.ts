import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "standalone",
  // Never copy saved meeting notes into the build we ship.
  outputFileTracingExcludes: { "/api/notes": ["./notes/**"] },
};

export default nextConfig;
