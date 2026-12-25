import { readAccount } from "@repo/db/bank-reads";
import { db, type Transaction } from "@repo/db/client";
import { bankAccounts, bankEntries } from "@repo/db/schema";
import { traced } from "@repo/trace";
import { and, gte, type SQL, sql } from "drizzle-orm";
import { HttpError } from "../errors";

export const postToAccount = traced(
  "postToAccount",
  "Changes a bank balance, only if there is enough",
  async (tx: Transaction, owner: SQL, amount: number, description: string) => {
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
  },
);

export const getAccount = traced(
  "getAccount",
  "Loads the account and its statement",
  async (customerId: number) => {
    const account = await readAccount(db, customerId);
    if (!account) throw new HttpError(401, "Sign in to continue");
    return account;
  },
);
