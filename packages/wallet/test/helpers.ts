import { randomInt, randomUUID } from "node:crypto";
import { db } from "@repo/db/client";
import { ledgerEntries } from "@repo/db/schema";
import { eq, sum } from "drizzle-orm";
import { openDeposit, registerUser, settleDeposit } from "../src";

export const createUser = async (balance = 0) => {
  const number = `9${randomInt(1e9).toString().padStart(9, "0")}`;
  const { id } = await registerUser({
    name: `User ${number}`,
    number,
    passwordHash: "unused",
  });
  if (balance) {
    const token = randomUUID();
    await openDeposit({ userId: id, token, amount: balance, provider: "Test" });
    await settleDeposit(token, balance);
  }
  return { id, number };
};

export const ledgerTotal = async (userId: number) => {
  const [row] = await db
    .select({ total: sum(ledgerEntries.amount) })
    .from(ledgerEntries)
    .where(eq(ledgerEntries.userId, userId));
  return Number(row?.total ?? 0);
};
