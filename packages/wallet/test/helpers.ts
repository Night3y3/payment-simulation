import { randomInt, randomUUID } from "node:crypto";
import { db } from "@repo/db/client";
import { openDeposit, registerUser, settleDeposit } from "../src";

const createdUserIds: number[] = [];

export const createUser = async (balance = 0) => {
  const number = `9${randomInt(1e9).toString().padStart(9, "0")}`;
  const { id } = await registerUser({
    name: `User ${number}`,
    number,
    passwordHash: "unused",
  });
  createdUserIds.push(id);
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

export const removeCreatedUsers = async () => {
  const ids = createdUserIds.splice(0);
  const byUser = { where: { userId: { in: ids } } };
  await db.p2pTransfer.deleteMany({
    where: { OR: [{ fromUserId: { in: ids } }, { toUserId: { in: ids } }] },
  });
  await db.ledgerEntry.deleteMany(byUser);
  await db.onRampTransaction.deleteMany(byUser);
  await db.offRampTransaction.deleteMany(byUser);
  await db.balance.deleteMany(byUser);
  await db.user.deleteMany({ where: { id: { in: ids } } });
};
