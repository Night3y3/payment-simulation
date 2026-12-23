import { cache } from "react";
import { createAuthOptions } from "@repo/auth/options";
import { db } from "@repo/db/client";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export const authOptions = createAuthOptions({
  cookieName: "paysim-wallet.session",
  secret: process.env.USER_AUTH_SECRET,
  url: process.env.USER_APP_URL,
  findAccount: (number) =>
    db.user.findUnique({
      where: { number },
      select: { id: true, name: true, password: true },
    }),
});

export const getUser = cache(async () => {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;
  return db.user.findUnique({
    where: { id: Number(session.user.id) },
    select: { id: true, name: true, number: true },
  });
});

export const requireUser = async (returnTo = "/dashboard") => {
  const user = await getUser();
  if (!user) redirect(`/signin?callbackUrl=${encodeURIComponent(returnTo)}`);
  return user;
};
