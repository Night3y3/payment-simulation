import bcrypt from "bcrypt";
import { db } from "../src/client";

const users = [
  { name: "Alice", number: "1111111111", password: "alice123", amount: 20_000 },
  { name: "Bob", number: "2222222222", password: "bob12345", amount: 2_000 },
];

for (const { name, number, password, amount } of users) {
  await db.user.upsert({
    where: { number },
    update: {},
    create: {
      name,
      number,
      password: await bcrypt.hash(password, 10),
      balance: { create: { amount, locked: 0 } },
      ledgerEntries: {
        create: {
          type: "OpeningBalance",
          amount,
          balanceAfter: amount,
          description: "Opening balance",
        },
      },
    },
  });
}

await db.merchant.upsert({
  where: { email: "shop@paysim.test" },
  update: {},
  create: {
    email: "shop@paysim.test",
    name: "Corner Shop",
    password: await bcrypt.hash("shop12345", 10),
  },
});

const BANK_BALANCE = 50_000_00;

const bankCustomers = [
  {
    fullName: "Alice",
    email: "alice@paysim.test",
    phone: "1111111111",
    password: "alice123",
    accountNumber: "500000000001",
  },
  {
    fullName: "Bob",
    email: "bob@paysim.test",
    phone: "2222222222",
    password: "bob12345",
    accountNumber: "500000000002",
  },
];

for (const { password, accountNumber, ...details } of bankCustomers) {
  await db.bankCustomer.upsert({
    where: { email: details.email },
    update: {},
    create: {
      ...details,
      passwordHash: await bcrypt.hash(password, 10),
      verifiedAt: new Date(),
      account: {
        create: {
          accountNumber,
          balance: BANK_BALANCE,
          entries: {
            create: {
              amount: BANK_BALANCE,
              balanceAfter: BANK_BALANCE,
              description: "Opening deposit",
            },
          },
        },
      },
    },
  });
}

await db.$disconnect();
