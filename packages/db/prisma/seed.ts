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

await db.$disconnect();
