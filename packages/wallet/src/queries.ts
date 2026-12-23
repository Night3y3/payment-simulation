import { db } from "@repo/db/client";

const PAGE_SIZE = 20;

export const getBalance = (userId: number) =>
  db.balance.findUniqueOrThrow({
    where: { userId },
    select: { amount: true, locked: true },
  });

export const getStatement = async (
  userId: number,
  { before, limit = PAGE_SIZE }: { before?: number; limit?: number } = {},
) => {
  const rows = await db.ledgerEntry.findMany({
    where: { userId, ...(before && { id: { lt: before } }) },
    orderBy: { id: "desc" },
    take: limit + 1,
  });
  const entries = rows.slice(0, limit);
  return {
    entries,
    nextCursor: rows.length > limit ? entries.at(-1)?.id : undefined,
  };
};

export const getRecentDeposits = (userId: number, limit = 5) =>
  db.onRampTransaction.findMany({
    where: { userId },
    orderBy: { startTime: "desc" },
    take: limit,
  });

export const getRecentWithdrawals = (userId: number, limit = 5) =>
  db.offRampTransaction.findMany({
    where: { userId },
    orderBy: { startTime: "desc" },
    take: limit,
  });
