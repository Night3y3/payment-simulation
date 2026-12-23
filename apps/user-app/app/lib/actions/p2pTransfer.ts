"use server";

import { getServerSession } from "next-auth";
import { parseRupees } from "@repo/shared/money";
import { transfer, WalletError } from "@repo/wallet";
import { authOptions } from "../auth";

export async function p2pTransfer(toNumber: string, rupees: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return { message: "Sign in to send money" };

  const amount = parseRupees(rupees);
  if (amount === null) return { message: "Enter a valid amount" };

  try {
    await transfer({ fromUserId: Number(session.user.id), toNumber, amount });
    return { message: "Money sent" };
  } catch (error) {
    if (error instanceof WalletError) return { message: error.message };
    throw error;
  }
}
