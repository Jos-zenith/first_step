import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    // The first stage used to live at /starter. Query strings are carried over.
    return [{ source: "/starter", destination: "/understand", permanent: false }];
  },
};

export default nextConfig;
