import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
  },
  async redirects() {
    return [
      {
        source: "/use-cases/digital-products",
        destination: "/use-cases/small-business",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
