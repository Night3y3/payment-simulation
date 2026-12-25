import { getSnapshot } from "@repo/practice/server/snapshot";
import { NextResponse } from "next/server";
import { getUser } from "../../../lib/auth";

export const GET = async () => {
  const user = await getUser();
  if (!user) return new NextResponse(null, { status: 401 });
  return NextResponse.json(
    await getSnapshot({ app: "wallet", userId: user.id }),
  );
};
