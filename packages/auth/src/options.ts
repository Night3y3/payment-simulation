import { withoutValues } from "@repo/db/errors";
import type { DefaultSession, NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { createAttemptLimiter } from "./attempt-limiter";
import { TOO_MANY_ATTEMPTS } from "./errors";
import { verifyPassword } from "./password";

const signInLimiter = createAttemptLimiter({ limit: 5, windowMs: 60_000 });

declare module "next-auth" {
  interface Session {
    user?: { id: string } & DefaultSession["user"];
  }
}

interface Account {
  id: number;
  name: string | null;
  password: string;
}

interface AuthConfig {
  // Cookies ignore the port, so apps on localhost need distinct names
  cookieName: string;
  secret: string | undefined;
  url: string | undefined;
  findAccount: (identifier: string) => Promise<Account | undefined>;
}

export const createAuthOptions = ({
  cookieName,
  secret,
  url,
  findAccount,
}: AuthConfig): NextAuthOptions => ({
  secret,
  session: { strategy: "jwt", maxAge: 24 * 60 * 60 },
  pages: { signIn: "/signin" },
  cookies: {
    sessionToken: {
      name: cookieName,
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: url?.startsWith("https:") ?? false,
      },
    },
  },
  providers: [
    CredentialsProvider({
      credentials: { identifier: {}, password: {} },
      async authorize(credentials) {
        if (!credentials?.identifier || !credentials.password) return null;
        const key = credentials.identifier.trim().toLowerCase();
        if (!signInLimiter.tryAcquire(key)) throw new Error(TOO_MANY_ATTEMPTS);
        const account = await findAccount(credentials.identifier).catch(
          (error: unknown) => {
            console.error(withoutValues(error));
            // The message ends up in the URL that NextAuth sends back
            throw new Error("Unavailable");
          },
        );
        const matches = await verifyPassword(
          credentials.password,
          account?.password,
        );
        if (!account || !matches) return null;
        signInLimiter.reset(key);
        return { id: String(account.id), name: account.name };
      },
    }),
  ],
  callbacks: {
    session({ token, session }) {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
  },
});
