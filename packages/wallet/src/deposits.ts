import { db } from "@repo/db/client";
import { assertAmount, postEntry } from "./ledger";

type Deposit = {
  userId: number;
  token: string;
  amount: number;
  provider: string;
};

export type SettlementResult = "applied" | "duplicate" | "mismatch" | "unknown";

const explainUnapplied = async (token: string): Promise<SettlementResult> => {
  const deposit = await db.onRampTransaction.findUnique({
    where: { token },
    select: { status: true },
  });
  if (!deposit) return "unknown";
  return deposit.status === "Processing" ? "mismatch" : "duplicate";
};

export const openDeposit = async (deposit: Deposit) => {
  assertAmount(deposit.amount);
  await db.onRampTransaction.create({
    data: { ...deposit, status: "Processing", startTime: new Date() },
  });
};

export const settleDeposit = async (
  token: string,
  amount: number,
): Promise<SettlementResult> => {
  const applied = await db.$transaction(async (tx) => {
    const [deposit] = await tx.onRampTransaction.updateManyAndReturn({
      where: { token, amount, status: "Processing" },
      data: { status: "Success" },
    });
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
};

export const failDeposit = async (
  token: string,
  failureReason: string,
): Promise<SettlementResult> => {
  const { count } = await db.onRampTransaction.updateMany({
    where: { token, status: "Processing" },
    data: { status: "Failure", failureReason },
  });
  return count ? "applied" : explainUnapplied(token);
};

export const findStaleDeposits = async (olderThan: Date, limit: number) => {
  const deposits = await db.onRampTransaction.findMany({
    where: { status: "Processing", startTime: { lt: olderThan } },
    orderBy: { startTime: "asc" },
    take: limit,
    select: { token: true },
  });
  return deposits.map(({ token }) => token);
};
