process.env.NEXTAUTH_URL = process.env.MERCHANT_APP_URL;

/** @type {import('next').NextConfig} */
module.exports = {
  transpilePackages: [
    "@repo/auth",
    "@repo/db",
    "@repo/shared",
    "@repo/ui",
    "@repo/wallet",
  ],
  experimental: {
    serverComponentsExternalPackages: [
      "@prisma/adapter-pg",
      "@prisma/client",
      "bcrypt",
    ],
  },
};
