import { randomUUID } from "node:crypto";
import { db } from "@repo/db/client";
import type { OffRampTransaction } from "@repo/db/types";
import type { BankClient } from "@repo/shared/bank-client";
import type { CreatePayout } from "@repo/shared/bank-contract";
import type { SettlementResult } from "./deposits";
import {
  assertAmount,
  recordEntry,
  updateBalance,
  updateMerchantBalance,
  type Transaction,
} from "./ledger";

type Owner =
  { userId: number; merchantId?: null } | { userId?: null; merchantId: number };

type WithdrawalRequest = Owner & { accountNumber: string; amount: number };

const updateOwnerBalance = (
  tx: Transaction,
  {
    userId,
    merchantId,
  }: { userId?: number | null; merchantId?: number | null },
  change: { amount?: number; locked?: number },
) => {
  if (userId) return updateBalance(tx, userId, change);
  if (merchantId) return updateMerchantBalance(tx, merchantId, change);
  throw new Error("A withdrawal must belong to a user or a merchant");
};

export const requestWithdrawal = async (request: WithdrawalRequest) => {
  const { amount } = request;
  assertAmount(amount);
  return db.$transaction(async (tx) => {
    await updateOwnerBalance(tx, request, { amount: -amount, locked: amount });
    return tx.offRampTransaction.create({
      data: { ...request, reference: randomUUID() },
      select: { reference: true, accountNumber: true, amount: true },
    });
  });
};

const finishWithdrawal = async (
  reference: string,
  data: { status: "Success" | "Failure"; failureReason?: string },
  apply: (tx: Transaction, withdrawal: OffRampTransaction) => Promise<unknown>,
): Promise<SettlementResult> => {
  const applied = await db.$transaction(async (tx) => {
    const [withdrawal] = await tx.offRampTransaction.updateManyAndReturn({
      where: { reference, status: "Processing" },
      data,
    });
    if (!withdrawal) return false;
    await apply(tx, withdrawal);
    return true;
  });
  if (applied) return "applied";
  return (await db.offRampTransaction.count({ where: { reference } }))
    ? "duplicate"
    : "unknown";
};

export const settleWithdrawal = (reference: string) =>
  finishWithdrawal(reference, { status: "Success" }, async (tx, withdrawal) => {
    const { userId, amount, accountNumber } = withdrawal;
    const balance = await updateOwnerBalance(tx, withdrawal, {
      locked: -amount,
    });
    if (!userId) return;
    await recordEntry(
      tx,
      {
        userId,
        type: "Withdrawal",
        amount: -amount,
        description: `To account ending ${accountNumber.slice(-4)}`,
      },
      balance,
    );
  });

export const failWithdrawal = (reference: string, failureReason: string) =>
  finishWithdrawal(
    reference,
    { status: "Failure", failureReason },
    (tx, withdrawal) =>
      updateOwnerBalance(tx, withdrawal, {
        amount: withdrawal.amount,
        locked: -withdrawal.amount,
      }),
  );

export const submitWithdrawal = async (
  bank: Pick<BankClient, "submitPayout">,
  { reference, accountNumber, amount }: CreatePayout,
) => {
  const result = await bank.submitPayout({ reference, accountNumber, amount });
  if (result === "rejected") {
    await failWithdrawal(reference, "The bank rejected this withdrawal");
  }
  return result;
};

export const findStaleWithdrawals = (olderThan: Date, limit: number) =>
  db.offRampTransaction.findMany({
    where: { status: "Processing", startTime: { lt: olderThan } },
    orderBy: { startTime: "asc" },
    take: limit,
    select: { reference: true, accountNumber: true, amount: true },
  });
