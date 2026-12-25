import { getSnapshot } from "@repo/practice/server/snapshot";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "../../../lib/auth";

export const GET = async () => {
  const session = await getServerSession(authOptions);
  if (!session?.user) return new NextResponse(null, { status: 401 });
  return NextResponse.json(
    await getSnapshot({ app: "merchant", merchantId: Number(session.user.id) }),
  );
};
