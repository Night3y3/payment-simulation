import { db } from "@repo/db/client";
import {
  balances,
  bankAccounts,
  bankCustomers,
  bankEntries,
  bankPayments,
  bankPayouts,
  ledgerEntries,
  merchants,
  offRampTransactions,
  onRampTransactions,
  p2pTransfers,
  paymentRequests,
  users,
  webhookDeliveries,
} from "@repo/db/schema";
import { desc, eq, inArray, or, type SQL } from "drizzle-orm";
import type { Owner, Snapshot } from "../types";

const ROWS_KEPT = 1_000;
const HIDDEN = "[hidden]";
const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;

type User = typeof users.$inferSelect;
type Merchant = typeof merchants.$inferSelect;

const hidePassword = <T extends { password: string }>(row: T) => ({
  ...row,
  password: HIDDEN,
});

/** Other people keep their name only. The rest is theirs */
const hideUser = (user: User) => ({
  ...hidePassword(user),
  number: `hidden-${user.id}`,
  email: null,
});
const hideMerchant = (merchant: Merchant) => ({
  ...hidePassword(merchant),
  email: `hidden-${merchant.id}`,
  balance: 0,
  locked: 0,
});

const findUsers = (ids: number[]) =>
  db.select().from(users).where(inArray(users.id, ids));

const findWithdrawals = (owner: SQL) =>
  db
    .select()
    .from(offRampTransactions)
    .where(owner)
    .orderBy(desc(offRampTransactions.id))
    .limit(ROWS_KEPT);

const isUuid = (value: string) => UUID.test(value);

/** What the bank and its webhooks did for these transfers */
const findBankSide = async (tokens: string[], references: string[]) => {
  // Transfers from before the bank existed have other tokens
  const deposits = tokens.filter(isUuid);
  const withdrawals = references.filter(isUuid);
  const [payments, payouts, deliveries] = await Promise.all([
    db.select().from(bankPayments).where(inArray(bankPayments.id, deposits)),
    db
      .select()
      .from(bankPayouts)
      .where(inArray(bankPayouts.reference, withdrawals)),
    db
      .select()
      .from(webhookDeliveries)
      .where(
        inArray(webhookDeliveries.reference, [...deposits, ...withdrawals]),
      ),
  ]);
  return [
    {
      name: "bank.BankPayment",
      rows: payments.map((payment) => ({ ...payment, customerId: null })),
    },
    { name: "bank.BankPayout", rows: payouts },
    {
      name: "bank.WebhookDelivery",
      rows: deliveries.map((delivery) => ({ ...delivery, traceSession: null })),
    },
  ];
};

const loadWallet = async (userId: number): Promise<Snapshot["tables"]> => {
  const [balance, entries, transfers, deposits, withdrawals, requests] =
    await Promise.all([
      db.select().from(balances).where(eq(balances.userId, userId)),
      db
        .select()
        .from(ledgerEntries)
        .where(eq(ledgerEntries.userId, userId))
        .orderBy(desc(ledgerEntries.id))
        .limit(ROWS_KEPT),
      db
        .select()
        .from(p2pTransfers)
        .where(
          or(
            eq(p2pTransfers.fromUserId, userId),
            eq(p2pTransfers.toUserId, userId),
          ),
        )
        .orderBy(desc(p2pTransfers.id))
        .limit(ROWS_KEPT),
      db
        .select()
        .from(onRampTransactions)
        .where(eq(onRampTransactions.userId, userId))
        .orderBy(desc(onRampTransactions.id))
        .limit(ROWS_KEPT),
      findWithdrawals(eq(offRampTransactions.userId, userId)),
      db
        .select()
        .from(paymentRequests)
        .where(eq(paymentRequests.payerId, userId))
        .orderBy(desc(paymentRequests.createdAt))
        .limit(ROWS_KEPT),
    ]);
  const [people, shops, bankSide] = await Promise.all([
    findUsers([
      userId,
      ...transfers.flatMap(({ fromUserId, toUserId }) => [
        fromUserId,
        toUserId,
      ]),
    ]),
    db
      .select()
      .from(merchants)
      .where(
        inArray(
          merchants.id,
          requests.map(({ merchantId }) => merchantId),
        ),
      ),
    findBankSide(
      deposits.map(({ token }) => token),
      withdrawals.map(({ reference }) => reference),
    ),
  ]);
  return [
    {
      name: "User",
      rows: people.map((person) =>
        person.id === userId ? hidePassword(person) : hideUser(person),
      ),
    },
    { name: "Merchant", rows: shops.map(hideMerchant) },
    { name: "Balance", rows: balance },
    { name: "LedgerEntry", rows: entries },
    { name: "p2pTransfer", rows: transfers },
    { name: "OnRampTransaction", rows: deposits },
    { name: "OffRampTransaction", rows: withdrawals },
    { name: "PaymentRequest", rows: requests },
    ...bankSide,
  ];
};

const loadMerchant = async (
  merchantId: number,
): Promise<Snapshot["tables"]> => {
  const [merchant, requests, withdrawals] = await Promise.all([
    db.select().from(merchants).where(eq(merchants.id, merchantId)),
    db
      .select()
      .from(paymentRequests)
      .where(eq(paymentRequests.merchantId, merchantId))
      .orderBy(desc(paymentRequests.createdAt))
      .limit(ROWS_KEPT),
    findWithdrawals(eq(offRampTransactions.merchantId, merchantId)),
  ]);
  const [payers, bankSide] = await Promise.all([
    findUsers(requests.flatMap(({ payerId }) => payerId ?? [])),
    findBankSide(
      [],
      withdrawals.map(({ reference }) => reference),
    ),
  ]);
  return [
    { name: "User", rows: payers.map(hideUser) },
    { name: "Merchant", rows: merchant.map(hidePassword) },
    { name: "PaymentRequest", rows: requests },
    { name: "OffRampTransaction", rows: withdrawals },
    ...bankSide,
  ];
};

const loadCustomer = async (
  customerId: number,
): Promise<Snapshot["tables"]> => {
  const [customer, accounts, payments] = await Promise.all([
    db.select().from(bankCustomers).where(eq(bankCustomers.id, customerId)),
    db
      .select()
      .from(bankAccounts)
      .where(eq(bankAccounts.customerId, customerId)),
    db
      .select()
      .from(bankPayments)
      .where(eq(bankPayments.customerId, customerId))
      .orderBy(desc(bankPayments.createdAt))
      .limit(ROWS_KEPT),
  ]);
  const [entries, payouts] = await Promise.all([
    db
      .select()
      .from(bankEntries)
      .where(
        inArray(
          bankEntries.accountId,
          accounts.map(({ id }) => id),
        ),
      )
      .orderBy(desc(bankEntries.id))
      .limit(ROWS_KEPT),
    db
      .select()
      .from(bankPayouts)
      .where(
        inArray(
          bankPayouts.accountNumber,
          accounts.map(({ accountNumber }) => accountNumber),
        ),
      )
      .orderBy(desc(bankPayouts.id))
      .limit(ROWS_KEPT),
  ]);
  return [
    {
      name: "bank.BankCustomer",
      rows: customer.map((row) => ({ ...row, passwordHash: HIDDEN })),
    },
    { name: "bank.BankAccount", rows: accounts },
    { name: "bank.BankEntry", rows: entries },
    { name: "bank.BankPayment", rows: payments },
    { name: "bank.BankPayout", rows: payouts },
  ];
};

const loadTables = (owner: Owner) => {
  if (owner.app === "wallet") return loadWallet(owner.userId);
  if (owner.app === "merchant") return loadMerchant(owner.merchantId);
  return loadCustomer(owner.customerId);
};

/** The real rows someone may see, without passwords or other people's details */
export const getSnapshot = async (owner: Owner): Promise<Snapshot> => ({
  owner,
  tables: await loadTables(owner),
});
