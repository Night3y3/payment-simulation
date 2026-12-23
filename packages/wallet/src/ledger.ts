import { Prisma } from "@repo/db/client";
import type { LedgerEntryType } from "@repo/db/types";
import { isValidAmount } from "@repo/shared/money";
import { WalletError } from "./errors";

export type Transaction = Prisma.TransactionClient;

type Entry = {
  userId: number;
  type: LedgerEntryType;
  amount: number;
  description: string;
};

const isRecordNotFound = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === "P2025";

export const assertAmount = (amount: number) => {
  if (!isValidAmount(amount)) throw new WalletError("Enter a valid amount");
};

export const updateBalance = async (
  tx: Transaction,
  userId: number,
  change: { amount?: number; locked?: number },
) => {
  const { amount = 0, locked = 0 } = change;
  try {
    return await tx.balance.update({
      where: {
        userId,
        amount: { gte: Math.max(0, -amount) },
        locked: { gte: Math.max(0, -locked) },
      },
      data: { amount: { increment: amount }, locked: { increment: locked } },
    });
  } catch (error) {
    if (isRecordNotFound(error)) throw new WalletError("Insufficient balance");
    throw error;
  }
};

export const recordEntry = (
  tx: Transaction,
  entry: Entry,
  balance: { amount: number; locked: number },
) =>
  tx.ledgerEntry.create({
    data: { ...entry, balanceAfter: balance.amount + balance.locked },
  });

export const postEntry = async (tx: Transaction, entry: Entry) => {
  const balance = await updateBalance(tx, entry.userId, {
    amount: entry.amount,
  });
  await recordEntry(tx, entry, balance);
};
