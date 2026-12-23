import type { Prisma } from "@repo/db/client";
import { db } from "@repo/db/client";
import { HttpError } from "../errors";

const STATEMENT_LENGTH = 30;

export const postToAccount = async (
  tx: Prisma.TransactionClient,
  where: { customerId: number } | { accountNumber: string },
  amount: number,
  description: string,
) => {
  const [account] = await tx.bankAccount.updateManyAndReturn({
    where: { ...where, balance: { gte: Math.max(0, -amount) } },
    data: { balance: { increment: amount } },
  });
  if (!account) return false;
  await tx.bankEntry.create({
    data: {
      accountId: account.id,
      amount,
      balanceAfter: account.balance,
      description,
    },
  });
  return true;
};

export const getAccount = async (customerId: number) => {
  const account = await db.bankAccount.findUnique({
    where: { customerId },
    select: {
      accountNumber: true,
      balance: true,
      customer: { select: { fullName: true } },
      entries: { orderBy: { id: "desc" }, take: STATEMENT_LENGTH },
    },
  });
  if (!account) throw new HttpError(401, "Sign in to continue");
  return account;
};
