import { desc, eq } from "drizzle-orm";
import type { Reader } from "./reader";
import { bankAccounts, bankCustomers, bankEntries } from "./schema";

const STATEMENT_LENGTH = 30;

export type Account = NonNullable<Awaited<ReturnType<typeof readAccount>>>;

export const readAccount = async (db: Reader, customerId: number) => {
  const [row] = await db
    .select({
      id: bankAccounts.id,
      accountNumber: bankAccounts.accountNumber,
      balance: bankAccounts.balance,
      customer: { id: bankCustomers.id, fullName: bankCustomers.fullName },
    })
    .from(bankAccounts)
    .innerJoin(bankCustomers, eq(bankCustomers.id, bankAccounts.customerId))
    .where(eq(bankAccounts.customerId, customerId));
  if (!row) return undefined;
  const { id, ...account } = row;
  const entries = await db
    .select()
    .from(bankEntries)
    .where(eq(bankEntries.accountId, id))
    .orderBy(desc(bankEntries.id))
    .limit(STATEMENT_LENGTH);
  return { ...account, entries };
};
