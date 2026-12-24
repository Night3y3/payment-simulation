import { db } from "@repo/db/client";
import { onRampTransactions } from "@repo/db/schema";
import { traced } from "@repo/trace";
import { and, asc, eq, lt } from "drizzle-orm";
import { assertAmount, postEntry } from "./ledger";

type Deposit = {
  userId: number;
  token: string;
  amount: number;
  provider: string;
};

export type SettlementResult = "applied" | "duplicate" | "mismatch" | "unknown";

const explainUnapplied = async (token: string): Promise<SettlementResult> => {
  const [deposit] = await db
    .select({ status: onRampTransactions.status })
    .from(onRampTransactions)
    .where(eq(onRampTransactions.token, token));
  if (!deposit) return "unknown";
  return deposit.status === "Processing" ? "mismatch" : "duplicate";
};

export const openDeposit = traced(
  "openDeposit",
  "Notes a deposit that waits for the bank",
  async (deposit: Deposit) => {
    assertAmount(deposit.amount);
    await db
      .insert(onRampTransactions)
      .values({ ...deposit, status: "Processing", startTime: new Date() });
  },
);

export const settleDeposit = traced(
  "settleDeposit",
  "Adds the money once the bank confirms it",
  async (token: string, amount: number): Promise<SettlementResult> => {
    const applied = await db.transaction(async (tx) => {
      const [deposit] = await tx
        .update(onRampTransactions)
        .set({ status: "Success" })
        .where(
          and(
            eq(onRampTransactions.token, token),
            eq(onRampTransactions.amount, amount),
            eq(onRampTransactions.status, "Processing"),
          ),
        )
        .returning();
      if (!deposit) return false;
      await postEntry(tx, {
        userId: deposit.userId,
        type: "Deposit",
        amount: deposit.amount,
        description: `From ${deposit.provider}`,
      });
      return true;
    });
    return applied ? "applied" : explainUnapplied(token);
  },
);

export const failDeposit = traced(
  "failDeposit",
  "Closes a deposit the bank did not approve",
  async (token: string, failureReason: string): Promise<SettlementResult> => {
    const { rowCount } = await db
      .update(onRampTransactions)
      .set({ status: "Failure", failureReason })
      .where(
        and(
          eq(onRampTransactions.token, token),
          eq(onRampTransactions.status, "Processing"),
        ),
      );
    return rowCount ? "applied" : explainUnapplied(token);
  },
);

export const findStaleDeposits = async (olderThan: Date, limit: number) => {
  const deposits = await db
    .select({ token: onRampTransactions.token })
    .from(onRampTransactions)
    .where(
      and(
        eq(onRampTransactions.status, "Processing"),
        lt(onRampTransactions.startTime, olderThan),
      ),
    )
    .orderBy(asc(onRampTransactions.startTime))
    .limit(limit);
  return deposits.map(({ token }) => token);
};
