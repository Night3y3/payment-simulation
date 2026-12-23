import { randomInt, randomUUID } from "node:crypto";
import { db } from "@repo/db/client";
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

export const balanceOf = (userId: number) =>
  db.balance.findUniqueOrThrow({
    where: { userId },
    select: { amount: true, locked: true },
  });

export const ledgerTotal = async (userId: number) => {
  const { _sum } = await db.ledgerEntry.aggregate({
    where: { userId },
    _sum: { amount: true },
  });
  return _sum.amount ?? 0;
};
