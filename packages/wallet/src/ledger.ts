import type { Transaction } from "@repo/db/client";
import {
  balances,
  type LedgerEntry,
  ledgerEntries,
  merchants,
} from "@repo/db/schema";
import { isValidAmount } from "@repo/shared/money";
import { traced } from "@repo/trace";
import { and, eq, gte, sql } from "drizzle-orm";
import { WalletError } from "./errors";

type Entry = {
  userId: number;
  type: LedgerEntry["type"];
  amount: number;
  description: string;
};

type BalanceChange = { amount?: number; locked?: number };

export const assertAmount = (amount: number) => {
  if (!isValidAmount(amount)) throw new WalletError("Enter a valid amount");
};

const requireFunds = <T>([row]: T[]) => {
  if (!row) throw new WalletError("Insufficient balance");
  return row;
};

export const updateBalance = traced(
  "updateBalance",
  "Changes a wallet balance, only if there is enough",
  async (
    tx: Transaction,
    userId: number,
    { amount = 0, locked = 0 }: BalanceChange,
  ) =>
    requireFunds(
      await tx
        .update(balances)
        .set({
          amount: sql`${balances.amount} + ${amount}`,
          locked: sql`${balances.locked} + ${locked}`,
        })
        .where(
          and(
            eq(balances.userId, userId),
            gte(balances.amount, Math.max(0, -amount)),
            gte(balances.locked, Math.max(0, -locked)),
          ),
        )
        .returning({ amount: balances.amount, locked: balances.locked }),
    ),
);

export const updateMerchantBalance = traced(
  "updateMerchantBalance",
  "Changes a merchant balance, only if there is enough",
  async (
    tx: Transaction,
    id: number,
    { amount = 0, locked = 0 }: BalanceChange,
  ) =>
    requireFunds(
      await tx
        .update(merchants)
        .set({
          balance: sql`${merchants.balance} + ${amount}`,
          locked: sql`${merchants.locked} + ${locked}`,
        })
        .where(
          and(
            eq(merchants.id, id),
            gte(merchants.balance, Math.max(0, -amount)),
            gte(merchants.locked, Math.max(0, -locked)),
          ),
        )
        .returning({ amount: merchants.balance, locked: merchants.locked }),
    ),
);

export const recordEntry = traced(
  "recordEntry",
  "Writes the change to the ledger",
  (
    tx: Transaction,
    entry: Entry,
    balance: { amount: number; locked: number },
  ) =>
    tx
      .insert(ledgerEntries)
      .values({ ...entry, balanceAfter: balance.amount + balance.locked }),
);

export const postEntry = traced(
  "postEntry",
  "Changes a balance and writes it to the ledger",
  async (tx: Transaction, entry: Entry) => {
    const balance = await updateBalance(tx, entry.userId, {
      amount: entry.amount,
    });
    await recordEntry(tx, entry, balance);
  },
);
