/** @type {import('next').NextConfig} */
module.exports = {
  transpilePackages: ["@repo/db", "@repo/shared", "@repo/ui", "@repo/wallet"],
  experimental: {
    serverComponentsExternalPackages: [
      "@prisma/client",
      "@prisma/adapter-pg",
      "bcrypt",
    ],
  },
};
