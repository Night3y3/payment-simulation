import { db, type Transaction } from "@repo/db/client";
import { bankAccounts, bankCustomers, bankEntries } from "@repo/db/schema";
import { and, desc, eq, gte, type SQL, sql } from "drizzle-orm";
import { HttpError } from "../errors";

const STATEMENT_LENGTH = 30;

export const postToAccount = async (
  tx: Transaction,
  owner: SQL,
  amount: number,
  description: string,
) => {
  const [account] = await tx
    .update(bankAccounts)
    .set({ balance: sql`${bankAccounts.balance} + ${amount}` })
    .where(and(owner, gte(bankAccounts.balance, Math.max(0, -amount))))
    .returning();
  if (!account) return false;
  await tx.insert(bankEntries).values({
    accountId: account.id,
    amount,
    balanceAfter: account.balance,
    description,
  });
  return true;
};

export const getAccount = async (customerId: number) => {
  const [row] = await db
    .select({
      id: bankAccounts.id,
      accountNumber: bankAccounts.accountNumber,
      balance: bankAccounts.balance,
      customer: { fullName: bankCustomers.fullName },
    })
    .from(bankAccounts)
    .innerJoin(bankCustomers, eq(bankCustomers.id, bankAccounts.customerId))
    .where(eq(bankAccounts.customerId, customerId));
  if (!row) throw new HttpError(401, "Sign in to continue");
  const { id, ...account } = row;
  const entries = await db
    .select()
    .from(bankEntries)
    .where(eq(bankEntries.accountId, id))
    .orderBy(desc(bankEntries.id))
    .limit(STATEMENT_LENGTH);
  return { ...account, entries };
};
