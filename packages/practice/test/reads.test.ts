import type { PGlite } from "@electric-sql/pglite";
import { readAccount } from "@repo/db/bank-reads";
import { formatDateTime } from "@repo/shared/date";
import { formatPaise } from "@repo/shared/money";
import {
  readBalance,
  readStatement,
  selectMerchant,
  selectMerchantWithdrawals,
  selectPaymentRequests,
  selectRecentDeposits,
  selectRecentWithdrawals,
  selectUser,
} from "@repo/wallet/reads";
import { drizzle } from "drizzle-orm/pg-proxy";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, runSql } from "../src/database";
import type { Snapshot } from "../src/types";

const createdAt = new Date("2026-01-02T03:04:05.678Z");
const ID = 7;
const uuid = (last: number) =>
  `00000000-0000-4000-8000-${String(last).padStart(12, "0")}`;

const transfer = { status: "Processing", amount: 500, startTime: createdAt };

const tables: Snapshot["tables"] = [
  {
    name: "User",
    rows: [{ id: ID, name: "Asha", number: "9000000001", password: "x" }],
  },
  {
    name: "Merchant",
    rows: [
      {
        id: ID,
        name: "Shop",
        email: "shop@paysim.test",
        password: "x",
        balance: 900,
        locked: 100,
      },
    ],
  },
  { name: "Balance", rows: [{ id: 1, userId: ID, amount: 1000, locked: 50 }] },
  {
    name: "LedgerEntry",
    rows: [1, 2, 3].map((id) => ({
      id,
      userId: ID,
      type: "Deposit",
      amount: 100,
      balanceAfter: id * 100,
      description: `Deposit ${id}`,
      createdAt,
    })),
  },
  {
    name: "OnRampTransaction",
    rows: [{ ...transfer, id: 1, userId: ID, token: "t", provider: "Bank" }],
  },
  {
    name: "OffRampTransaction",
    rows: [
      { id: 1, userId: ID },
      { id: 2, merchantId: ID },
    ].map((owner) => ({
      ...transfer,
      ...owner,
      reference: uuid(owner.id),
      accountNumber: "500000000001",
    })),
  },
  {
    name: "PaymentRequest",
    rows: [
      {
        id: uuid(1),
        merchantId: ID,
        amount: 250,
        description: "Tea",
        status: "Open",
        createdAt,
      },
    ],
  },
  {
    name: "bank.BankCustomer",
    rows: [
      {
        id: ID,
        fullName: "Asha Roy",
        email: "asha@paysim.test",
        phone: "9000000001",
        passwordHash: "x",
        createdAt,
      },
    ],
  },
  {
    name: "bank.BankAccount",
    rows: [
      { id: 3, accountNumber: "500000000001", balance: 800, customerId: ID },
    ],
  },
  {
    name: "bank.BankEntry",
    rows: [
      {
        id: 1,
        accountId: 3,
        amount: 800,
        balanceAfter: 800,
        description: "Opening deposit",
        createdAt,
      },
    ],
  },
];

let database: PGlite;
const db = drizzle(async (sql, params) => ({
  rows: (await database.query(sql, params, { rowMode: "array" })).rows,
}));
const run = async (sql: string) =>
  expect(await runSql(database, sql)).toMatchObject({ ok: true });

beforeEach(async () => {
  database = await createDatabase({
    owner: { app: "wallet", userId: ID },
    tables,
  });
});
afterEach(() => database.close());

describe("page reads on the practice copy", () => {
  it("reads the wallet pages", async () => {
    expect(await selectUser(db, ID)).toEqual([
      { id: ID, name: "Asha", number: "9000000001" },
    ]);
    expect(await readBalance(db, ID)).toEqual({ amount: 1000, locked: 50 });
    expect(await selectRecentDeposits(db, ID)).toMatchObject([transfer]);
    expect(await selectRecentWithdrawals(db, ID)).toMatchObject([{ id: 1 }]);
  });

  it("pages through the statement", async () => {
    const newest = await readStatement(db, ID, { limit: 2 });
    expect(newest.entries.map(({ id }) => id)).toEqual([3, 2]);
    expect(newest.entries[0]?.createdAt).toEqual(createdAt);
    const older = await readStatement(db, ID, { before: newest.nextCursor });
    expect(older.entries.map(({ id }) => id)).toEqual([1]);
    expect(older.nextCursor).toBeUndefined();
  });

  it("reads the merchant pages", async () => {
    expect(await selectMerchant(db, ID)).toMatchObject([
      { name: "Shop", balance: 900, locked: 100 },
    ]);
    expect(await selectPaymentRequests(db, ID)).toMatchObject([
      { description: "Tea", createdAt },
    ]);
    expect(await selectMerchantWithdrawals(db, ID)).toMatchObject([{ id: 2 }]);
  });

  it("reads the bank account with dates, not text", async () => {
    expect(await readAccount(db, ID)).toMatchObject({
      balance: 800,
      customer: { id: ID, fullName: "Asha Roy" },
      entries: [{ amount: 800, createdAt }],
    });
    expect(await readAccount(db, 1)).toBeUndefined();
  });

  it("shows what SQL changed", async () => {
    await run(`UPDATE "Balance" SET amount = 5; UPDATE "User" SET name = NULL`);
    expect(await readBalance(db, ID)).toEqual({ amount: 5, locked: 50 });
    expect(await selectUser(db, ID)).toMatchObject([{ name: null }]);
  });

  it("rejects when the balance is gone", async () => {
    await run(`DELETE FROM "Balance"`);
    await expect(readBalance(db, ID)).rejects.toThrow();
  });

  it("gives values the page can still show after odd changes", async () => {
    await run(`
      ALTER TABLE "LedgerEntry" ALTER COLUMN amount DROP NOT NULL;
      ALTER TABLE "LedgerEntry" ALTER COLUMN "createdAt" DROP NOT NULL;
      UPDATE "LedgerEntry" SET amount = NULL, "createdAt" = NULL`);
    const { entries } = await readStatement(db, ID, { limit: 1 });
    const [entry] = entries;
    expect(formatPaise(entry!.amount)).toBe("Unknown amount");
    expect(formatDateTime(entry!.createdAt)).toBe("Unknown date");
  });
});
