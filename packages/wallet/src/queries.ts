import { db, requireRow } from "@repo/db/client";
import {
  balances,
  ledgerEntries,
  offRampTransactions,
  onRampTransactions,
} from "@repo/db/schema";
import { traced } from "@repo/trace";
import { and, desc, eq, lt } from "drizzle-orm";

const PAGE_SIZE = 20;
const RECENT_TRANSFERS = 5;

export const getBalance = traced(
  "getBalance",
  "Loads what is available and what is held",
  async (userId: number) =>
    requireRow(
      await db
        .select({ amount: balances.amount, locked: balances.locked })
        .from(balances)
        .where(eq(balances.userId, userId)),
    ),
);

export const getStatement = traced(
  "getStatement",
  "Loads ledger entries, newest first",
  async (
    userId: number,
    { before, limit = PAGE_SIZE }: { before?: number; limit?: number } = {},
  ) => {
    const rows = await db
      .select()
      .from(ledgerEntries)
      .where(
        and(
          eq(ledgerEntries.userId, userId),
          before ? lt(ledgerEntries.id, before) : undefined,
        ),
      )
      .orderBy(desc(ledgerEntries.id))
      .limit(limit + 1);
    const entries = rows.slice(0, limit);
    return {
      entries,
      nextCursor: rows.length > limit ? entries.at(-1)?.id : undefined,
    };
  },
);

export const getRecentDeposits = traced(
  "getRecentDeposits",
  "Loads the latest deposits",
  (userId: number) =>
    db
      .select()
      .from(onRampTransactions)
      .where(eq(onRampTransactions.userId, userId))
      .orderBy(desc(onRampTransactions.startTime))
      .limit(RECENT_TRANSFERS),
);

export const getRecentWithdrawals = traced(
  "getRecentWithdrawals",
  "Loads the latest withdrawals",
  (userId: number) =>
    db
      .select()
      .from(offRampTransactions)
      .where(eq(offRampTransactions.userId, userId))
      .orderBy(desc(offRampTransactions.startTime))
      .limit(RECENT_TRANSFERS),
);
