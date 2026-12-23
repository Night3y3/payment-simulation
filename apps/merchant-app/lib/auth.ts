import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { db } from "@repo/db/client";

export const authOptions: NextAuthOptions = {
  secret: process.env.MERCHANT_AUTH_SECRET,
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (!user.email) return false;

      const profile = {
        name: user.name,
        auth_type:
          account?.provider === "google"
            ? ("Google" as const)
            : ("Github" as const),
      };
      await db.merchant.upsert({
        where: { email: user.email },
        create: { email: user.email, ...profile },
        update: profile,
      });
      return true;
    },
  },
};
