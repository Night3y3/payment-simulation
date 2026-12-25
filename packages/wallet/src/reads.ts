import type { Reader } from "@repo/db/reader";
import { requireRow } from "@repo/db/require-row";
import {
  balances,
  ledgerEntries,
  merchants,
  offRampTransactions,
  onRampTransactions,
  paymentRequests,
  users,
} from "@repo/db/schema";
import { and, desc, eq, lt } from "drizzle-orm";

const PAGE_SIZE = 20;
const RECENT_TRANSFERS = 5;
const RECENT_REQUESTS = 50;
const RECENT_MERCHANT_WITHDRAWALS = 10;

export interface StatementPage {
  before?: number;
  limit?: number;
}

export const selectUser = (db: Reader, id: number) =>
  db
    .select({ id: users.id, name: users.name, number: users.number })
    .from(users)
    .where(eq(users.id, id));

export const selectMerchant = (db: Reader, id: number) =>
  db
    .select({
      id: merchants.id,
      name: merchants.name,
      email: merchants.email,
      balance: merchants.balance,
      locked: merchants.locked,
    })
    .from(merchants)
    .where(eq(merchants.id, id));

export const readBalance = async (db: Reader, userId: number) =>
  requireRow(
    await db
      .select({ amount: balances.amount, locked: balances.locked })
      .from(balances)
      .where(eq(balances.userId, userId)),
  );

export const readStatement = async (
  db: Reader,
  userId: number,
  { before, limit = PAGE_SIZE }: StatementPage = {},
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
};

export const selectRecentDeposits = (db: Reader, userId: number) =>
  db
    .select()
    .from(onRampTransactions)
    .where(eq(onRampTransactions.userId, userId))
    .orderBy(desc(onRampTransactions.startTime))
    .limit(RECENT_TRANSFERS);

export const selectRecentWithdrawals = (db: Reader, userId: number) =>
  db
    .select()
    .from(offRampTransactions)
    .where(eq(offRampTransactions.userId, userId))
    .orderBy(desc(offRampTransactions.startTime))
    .limit(RECENT_TRANSFERS);

export const selectPaymentRequests = (db: Reader, merchantId: number) =>
  db
    .select()
    .from(paymentRequests)
    .where(eq(paymentRequests.merchantId, merchantId))
    .orderBy(desc(paymentRequests.createdAt))
    .limit(RECENT_REQUESTS);

export const selectMerchantWithdrawals = (db: Reader, merchantId: number) =>
  db
    .select()
    .from(offRampTransactions)
    .where(eq(offRampTransactions.merchantId, merchantId))
    .orderBy(desc(offRampTransactions.startTime))
    .limit(RECENT_MERCHANT_WITHDRAWALS);
