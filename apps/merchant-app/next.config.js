process.env.NEXTAUTH_URL = process.env.MERCHANT_APP_URL;

/** @type {import('next').NextConfig} */
module.exports = {
  transpilePackages: [
    "@repo/auth",
    "@repo/db",
    "@repo/inspector",
    "@repo/shared",
    "@repo/trace",
    "@repo/ui",
    "@repo/wallet",
  ],
  serverExternalPackages: ["bcrypt", "pg"],
};
