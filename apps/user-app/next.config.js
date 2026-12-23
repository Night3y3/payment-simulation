/** @type {import('next').NextConfig} */
module.exports = {
  transpilePackages: ["@repo/db", "@repo/ui"],
  experimental: {
    serverComponentsExternalPackages: [
      "@prisma/client",
      "@prisma/adapter-pg",
      "bcrypt",
    ],
  },
};
