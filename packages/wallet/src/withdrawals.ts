import { randomUUID } from "node:crypto";
import { db, type Transaction } from "@repo/db/client";
import { offRampTransactions, type Withdrawal } from "@repo/db/schema";
import type { BankClient } from "@repo/shared/bank-client";
import type { CreatePayout } from "@repo/shared/bank-contract";
import { traced } from "@repo/trace";
import { and, asc, eq, lt } from "drizzle-orm";
import type { SettlementResult } from "./deposits";
import {
  assertAmount,
  recordEntry,
  updateBalance,
  updateMerchantBalance,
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

export const requestWithdrawal = traced(
  "requestWithdrawal",
  "Holds the money and notes the withdrawal",
  async (request: WithdrawalRequest) => {
    const { amount } = request;
    assertAmount(amount);
    return db.transaction(async (tx) => {
      await updateOwnerBalance(tx, request, {
        amount: -amount,
        locked: amount,
      });
      const withdrawal = { ...request, reference: randomUUID() };
      await tx.insert(offRampTransactions).values(withdrawal);
      return withdrawal;
    });
  },
);

const finishWithdrawal = async (
  reference: string,
  data: { status: "Success" | "Failure"; failureReason?: string },
  apply: (tx: Transaction, withdrawal: Withdrawal) => Promise<unknown>,
): Promise<SettlementResult> => {
  const applied = await db.transaction(async (tx) => {
    const [withdrawal] = await tx
      .update(offRampTransactions)
      .set(data)
      .where(
        and(
          eq(offRampTransactions.reference, reference),
          eq(offRampTransactions.status, "Processing"),
        ),
      )
      .returning();
    if (!withdrawal) return false;
    await apply(tx, withdrawal);
    return true;
  });
  if (applied) return "applied";
  const isKnown = await db.$count(
    offRampTransactions,
    eq(offRampTransactions.reference, reference),
  );
  return isKnown ? "duplicate" : "unknown";
};

export const settleWithdrawal = traced(
  "settleWithdrawal",
  "Lets go of the held money after the bank paid it out",
  (reference: string) =>
    finishWithdrawal(
      reference,
      { status: "Success" },
      async (tx, withdrawal) => {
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
      },
    ),
);

export const failWithdrawal = traced(
  "failWithdrawal",
  "Gives the held money back",
  (reference: string, failureReason: string) =>
    finishWithdrawal(
      reference,
      { status: "Failure", failureReason },
      (tx, withdrawal) =>
        updateOwnerBalance(tx, withdrawal, {
          amount: withdrawal.amount,
          locked: -withdrawal.amount,
        }),
    ),
);

export const submitWithdrawal = traced(
  "submitWithdrawal",
  "Asks the bank to pay a withdrawal out",
  async (
    bank: Pick<BankClient, "submitPayout">,
    { reference, accountNumber, amount }: CreatePayout,
  ) => {
    const result = await bank.submitPayout({
      reference,
      accountNumber,
      amount,
    });
    if (result === "rejected") {
      await failWithdrawal(reference, "The bank rejected this withdrawal");
    }
    return result;
  },
);

export const findStaleWithdrawals = (olderThan: Date, limit: number) =>
  db
    .select({
      reference: offRampTransactions.reference,
      accountNumber: offRampTransactions.accountNumber,
      amount: offRampTransactions.amount,
    })
    .from(offRampTransactions)
    .where(
      and(
        eq(offRampTransactions.status, "Processing"),
        lt(offRampTransactions.startTime, olderThan),
      ),
    )
    .orderBy(asc(offRampTransactions.startTime))
    .limit(limit);
