import { cache } from "react";
import { createAuthOptions } from "@repo/auth/options";
import { db } from "@repo/db/client";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export const authOptions = createAuthOptions({
  cookieName: "paysim-merchant.session",
  secret: process.env.MERCHANT_AUTH_SECRET,
  url: process.env.MERCHANT_APP_URL,
  findAccount: (email) =>
    db.merchant.findUnique({
      where: { email: email.trim().toLowerCase() },
      select: { id: true, name: true, password: true },
    }),
});

export const requireMerchant = cache(async () => {
  const session = await getServerSession(authOptions);
  const merchant =
    session?.user &&
    (await db.merchant.findUnique({
      where: { id: Number(session.user.id) },
      select: {
        id: true,
        name: true,
        email: true,
        balance: true,
        locked: true,
      },
    }));
  if (!merchant) redirect("/signin");
  return merchant;
});
