import { randomUUID } from "node:crypto";
import { db } from "@repo/db/client";
import type { BankClient } from "@repo/shared/bank-client";
import type { CreatePayout } from "@repo/shared/bank-contract";
import type { SettlementResult } from "./deposits";
import {
  assertAmount,
  recordEntry,
  updateBalance,
  type Transaction,
} from "./ledger";

type WithdrawalRequest = {
  userId: number;
  accountNumber: string;
  amount: number;
};

export const requestWithdrawal = async (request: WithdrawalRequest) => {
  assertAmount(request.amount);
  const { userId, amount } = request;
  return db.$transaction(async (tx) => {
    await updateBalance(tx, userId, { amount: -amount, locked: amount });
    return tx.offRampTransaction.create({
      data: { ...request, reference: randomUUID() },
      select: { reference: true, accountNumber: true, amount: true },
    });
  });
};

const finishWithdrawal = async (
  reference: string,
  data: { status: "Success" | "Failure"; failureReason?: string },
  apply: (
    tx: Transaction,
    withdrawal: { userId: number; amount: number; accountNumber: string },
  ) => Promise<unknown>,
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
  finishWithdrawal(
    reference,
    { status: "Success" },
    async (tx, { userId, amount, accountNumber }) => {
      const balance = await updateBalance(tx, userId, { locked: -amount });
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
    },
  );

export const failWithdrawal = (reference: string, failureReason: string) =>
  finishWithdrawal(
    reference,
    { status: "Failure", failureReason },
    (tx, { userId, amount }) =>
      updateBalance(tx, userId, { amount, locked: -amount }),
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
