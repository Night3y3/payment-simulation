import { randomInt, randomUUID } from "node:crypto";
import { db, requireRow } from "@repo/db/client";
import {
  balances,
  bankCustomers,
  merchants,
  onRampTransactions,
  p2pTransfers,
  paymentRequests,
  users,
} from "@repo/db/schema";
import { afterAll, expect, it } from "vitest";
import { createDatabase, runSql } from "../src/database";
import { getSnapshot } from "../src/server/snapshot";
import type { Snapshot } from "../src/types";

const SECRET = "secret-hash";

afterAll(() => db.$client.end());

const createUser = async (name: string) => {
  const number = `7${randomInt(1e9).toString().padStart(9, "0")}`;
  const user = requireRow(
    await db
      .insert(users)
      .values({ name, number, password: SECRET })
      .returning(),
  );
  await db.insert(balances).values({ userId: user.id, amount: 100, locked: 0 });
  return user;
};

const createMerchant = async () =>
  requireRow(
    await db
      .insert(merchants)
      .values({
        email: `${randomUUID()}@paysim.test`,
        password: SECRET,
        balance: 777,
      })
      .returning(),
  );

const rowsIn = ({ tables }: Snapshot, table: string) =>
  tables.find(({ name }) => name === table)?.rows;

it("gives a wallet its own rows, and only names of other people", async () => {
  const [asha, bilal, stranger] = await Promise.all([
    createUser("Asha"),
    createUser("Bilal"),
    createUser("Stranger"),
  ]);
  const shop = await createMerchant();
  await db.insert(p2pTransfers).values({
    fromUserId: asha.id,
    toUserId: bilal.id,
    amount: 5,
    timestamp: new Date(),
  });
  await db.insert(onRampTransactions).values({
    userId: asha.id,
    token: `old-token-${asha.id}`,
    provider: "Old bank",
    amount: 5,
    status: "Success",
    startTime: new Date(),
  });
  await db.insert(paymentRequests).values({
    merchantId: shop.id,
    amount: 10,
    description: "Tea",
    status: "Paid",
    payerId: asha.id,
  });

  const snapshot = await getSnapshot({ app: "wallet", userId: asha.id });
  const text = JSON.stringify(snapshot);
  expect(text).toContain(asha.number);
  expect(text).toContain("Bilal");
  for (const hidden of [
    SECRET,
    bilal.number,
    shop.email,
    '"balance":777',
    "Stranger",
  ]) {
    expect(text).not.toContain(hidden);
  }
  expect(text).not.toContain(stranger.number);
  expect(rowsIn(snapshot, "Balance")).toHaveLength(1);

  const copy = await createDatabase(JSON.parse(text));
  const joined = await runSql(
    copy,
    `SELECT u."name" FROM "p2pTransfer" t JOIN "User" u ON u."id" = t."toUserId"`,
  );
  expect(joined).toMatchObject({ statements: [{ rows: [["Bilal"]] }] });
  await copy.close();
}, 30_000);

it("gives a merchant its own balance and requests", async () => {
  const [shop, other, payer] = await Promise.all([
    createMerchant(),
    createMerchant(),
    createUser("Payer"),
  ]);
  const request = { amount: 10, status: "Paid", payerId: payer.id } as const;
  await db.insert(paymentRequests).values([
    { ...request, merchantId: shop.id, description: "Mine" },
    { ...request, merchantId: other.id, description: "Not mine" },
  ]);
  const snapshot = await getSnapshot({ app: "merchant", merchantId: shop.id });
  const text = JSON.stringify(snapshot);
  expect(rowsIn(snapshot, "Merchant")).toMatchObject([{ balance: 777 }]);
  for (const hidden of [SECRET, payer.number, "Not mine", other.email]) {
    expect(text).not.toContain(hidden);
  }
});

it("gives a bank customer their account without the password", async () => {
  const customer = requireRow(
    await db
      .insert(bankCustomers)
      .values({
        fullName: "Asha",
        email: `${randomUUID()}@paysim.test`,
        phone: randomUUID(),
        passwordHash: SECRET,
      })
      .returning(),
  );
  const snapshot = await getSnapshot({ app: "bank", customerId: customer.id });
  expect(rowsIn(snapshot, "bank.BankCustomer")).toHaveLength(1);
  expect(JSON.stringify(snapshot)).not.toContain(SECRET);
});
