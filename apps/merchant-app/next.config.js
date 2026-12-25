process.env.NEXTAUTH_URL = process.env.MERCHANT_APP_URL;

/** @type {import('next').NextConfig} */
module.exports = {
  transpilePackages: [
    "@repo/auth",
    "@repo/db",
    "@repo/inspector",
    "@repo/practice",
    "@repo/shared",
    "@repo/trace",
    "@repo/ui",
    "@repo/wallet",
  ],
  // The dev server would print the arguments of every action, passwords included
  logging: { serverFunctions: false },
  serverExternalPackages: ["bcrypt", "pg"],
};
