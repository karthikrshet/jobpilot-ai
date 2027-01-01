/** @type {import('next').NextConfig} */
const nextConfig = {
  // The Docker image runs the small standalone server
  output: "standalone",

  serverExternalPackages: [
    "pdf-parse",
    "mammoth",
    "@prisma/client",
  ],

  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
      };
    }

    return config;
  },
};

module.exports = nextConfig;
