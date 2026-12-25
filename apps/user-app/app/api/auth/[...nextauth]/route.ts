import NextAuth from "next-auth";
import type { NextRequest } from "next/server";
import { authOptions } from "../../../../lib/auth";
import { recordAction } from "../../../../lib/recorder";

type AuthContext = { params: Promise<{ nextauth: string[] }> };

const handler: (
  request: NextRequest,
  context: AuthContext,
) => Promise<Response> = NextAuth(authOptions);

const signIn = recordAction("Sign in", handler);

export const GET = handler;

export const POST = async (request: NextRequest, context: AuthContext) => {
  const isSignIn = (await context.params).nextauth.includes("callback");
  return isSignIn ? signIn(request, context) : handler(request, context);
};
