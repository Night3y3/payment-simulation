import bcrypt from "bcrypt";
import { db, requireRow } from "../src/client";
import {
  balances,
  bankAccounts,
  bankCustomers,
  bankEntries,
  ledgerEntries,
  merchants,
  users,
} from "../src/schema";

const BANK_BALANCE = 50_000_00;

const walletUsers = [
  { name: "Alice", number: "1111111111", password: "alice123", amount: 20_000 },
  { name: "Bob", number: "2222222222", password: "bob12345", amount: 2_000 },
];

const customers = [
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

const hash = (password: string) => bcrypt.hash(password, 10);

const seedUser = async ({
  name,
  number,
  password,
  amount,
}: (typeof walletUsers)[number]) => {
  const passwordHash = await hash(password);
  await db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({ name, number, password: passwordHash })
      .onConflictDoNothing({ target: users.number })
      .returning({ id: users.id });
    if (!user) return;
    await tx.insert(balances).values({ userId: user.id, amount, locked: 0 });
    await tx.insert(ledgerEntries).values({
      userId: user.id,
      type: "OpeningBalance",
      amount,
      balanceAfter: amount,
      description: "Opening balance",
    });
  });
};

const seedCustomer = async ({
  password,
  accountNumber,
  ...details
}: (typeof customers)[number]) => {
  const passwordHash = await hash(password);
  await db.transaction(async (tx) => {
    const [customer] = await tx
      .insert(bankCustomers)
      .values({ ...details, passwordHash, verifiedAt: new Date() })
      .onConflictDoNothing({ target: bankCustomers.email })
      .returning({ id: bankCustomers.id });
    if (!customer) return;
    const account = requireRow(
      await tx
        .insert(bankAccounts)
        .values({
          accountNumber,
          balance: BANK_BALANCE,
          customerId: customer.id,
        })
        .returning({ id: bankAccounts.id }),
    );
    await tx.insert(bankEntries).values({
      accountId: account.id,
      amount: BANK_BALANCE,
      balanceAfter: BANK_BALANCE,
      description: "Opening deposit",
    });
  });
};

try {
  for (const user of walletUsers) await seedUser(user);
  for (const customer of customers) await seedCustomer(customer);
  await db
    .insert(merchants)
    .values({
      email: "shop@paysim.test",
      name: "Corner Shop",
      password: await hash("shop12345"),
    })
    .onConflictDoNothing({ target: merchants.email });
} finally {
  await db.$client.end();
}
