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

const requireFunds = async <T>(update: Promise<T>) => {
  try {
    return await update;
  } catch (error) {
    if (isRecordNotFound(error)) throw new WalletError("Insufficient balance");
    throw error;
  }
};

export const updateBalance = (
  tx: Transaction,
  userId: number,
  change: { amount?: number; locked?: number },
) => {
  const { amount = 0, locked = 0 } = change;
  return requireFunds(
    tx.balance.update({
      where: {
        userId,
        amount: { gte: Math.max(0, -amount) },
        locked: { gte: Math.max(0, -locked) },
      },
      data: { amount: { increment: amount }, locked: { increment: locked } },
    }),
  );
};

export const updateMerchantBalance = async (
  tx: Transaction,
  id: number,
  change: { amount?: number; locked?: number },
) => {
  const { amount = 0, locked = 0 } = change;
  const merchant = await requireFunds(
    tx.merchant.update({
      where: {
        id,
        balance: { gte: Math.max(0, -amount) },
        locked: { gte: Math.max(0, -locked) },
      },
      data: { balance: { increment: amount }, locked: { increment: locked } },
    }),
  );
  return { amount: merchant.balance, locked: merchant.locked };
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
