import { cache } from "react";
import { createAuthOptions } from "@repo/auth/options";
import { db } from "@repo/db/client";
import { merchants } from "@repo/db/schema";
import { traced } from "@repo/trace";
import { eq } from "drizzle-orm";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export const authOptions = createAuthOptions({
  cookieName: "paysim-merchant.session",
  secret: process.env.MERCHANT_AUTH_SECRET,
  url: process.env.MERCHANT_APP_URL,
  findAccount: async (email) => {
    const [merchant] = await db
      .select({
        id: merchants.id,
        name: merchants.name,
        password: merchants.password,
      })
      .from(merchants)
      .where(eq(merchants.email, email.trim().toLowerCase()));
    return merchant;
  },
});

export const requireMerchant = cache(
  traced(
    "requireMerchant",
    "Loads the merchant this session belongs to",
    async () => {
      const session = await getServerSession(authOptions);
      if (!session?.user) redirect("/signin");
      const [merchant] = await db
        .select({
          id: merchants.id,
          name: merchants.name,
          email: merchants.email,
          balance: merchants.balance,
          locked: merchants.locked,
        })
        .from(merchants)
        .where(eq(merchants.id, Number(session.user.id)));
      if (!merchant) redirect("/signin");
      return merchant;
    },
  ),
);
