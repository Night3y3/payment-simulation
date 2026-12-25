import { cache } from "react";
import { createAuthOptions } from "@repo/auth/options";
import { db } from "@repo/db/client";
import { users } from "@repo/db/schema";
import { traced } from "@repo/trace";
import { eq } from "drizzle-orm";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export const authOptions = createAuthOptions({
  cookieName: "paysim-wallet.session",
  secret: process.env.USER_AUTH_SECRET,
  url: process.env.USER_APP_URL,
  findAccount: async (number) => {
    const [user] = await db
      .select({ id: users.id, name: users.name, password: users.password })
      .from(users)
      .where(eq(users.number, number));
    return user;
  },
});

export const getUser = cache(
  traced("getUser", "Loads the user this session belongs to", async () => {
    const session = await getServerSession(authOptions);
    if (!session?.user) return null;
    const [user] = await db
      .select({ id: users.id, name: users.name, number: users.number })
      .from(users)
      .where(eq(users.id, Number(session.user.id)));
    return user;
  }),
);

export const requireUser = async (returnTo = "/dashboard") => {
  const user = await getUser();
  if (!user) redirect(`/signin?callbackUrl=${encodeURIComponent(returnTo)}`);
  return user;
};
