import type { CallSpan, TraceKind } from "@repo/trace/types";
import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgSchema,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const instant = () => timestamp({ precision: 3 });
const createdNow = () =>
  instant()
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`);
const id = () =>
  uuid()
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

export const ledgerEntryType = pgEnum("LedgerEntryType", [
  "OpeningBalance",
  "Deposit",
  "Withdrawal",
  "TransferIn",
  "TransferOut",
  "MerchantPayment",
]);

export const rampStatus = pgEnum("OnRampStatus", [
  "Success",
  "Failure",
  "Processing",
]);

export const paymentRequestStatus = pgEnum("PaymentRequestStatus", [
  "Open",
  "Paid",
  "Cancelled",
]);

export const users = pgTable(
  "User",
  {
    id: serial().primaryKey(),
    email: text(),
    name: text(),
    number: text().notNull(),
    password: text().notNull(),
  },
  (table) => [
    uniqueIndex("User_email_key").on(table.email),
    uniqueIndex("User_number_key").on(table.number),
  ],
);

export const balances = pgTable(
  "Balance",
  {
    id: serial().primaryKey(),
    userId: integer().notNull(),
    amount: integer().notNull(),
    locked: integer().notNull(),
  },
  (table) => [
    uniqueIndex("Balance_userId_key").on(table.userId),
    foreignKey({
      name: "Balance_userId_fkey",
      columns: [table.userId],
      foreignColumns: [users.id],
    })
      .onDelete("restrict")
      .onUpdate("cascade"),
    check(
      "Balance_non_negative",
      sql`${table.amount} >= 0 AND ${table.locked} >= 0`,
    ),
  ],
);

export const ledgerEntries = pgTable(
  "LedgerEntry",
  {
    id: serial().primaryKey(),
    userId: integer().notNull(),
    type: ledgerEntryType().notNull(),
    amount: integer().notNull(),
    balanceAfter: integer().notNull(),
    description: text().notNull(),
    createdAt: createdNow(),
  },
  (table) => [
    index("LedgerEntry_userId_id_idx").on(
      table.userId,
      table.id.desc().nullsFirst(),
    ),
    foreignKey({
      name: "LedgerEntry_userId_fkey",
      columns: [table.userId],
      foreignColumns: [users.id],
    })
      .onDelete("restrict")
      .onUpdate("cascade"),
  ],
);

export const p2pTransfers = pgTable(
  "p2pTransfer",
  {
    id: serial().primaryKey(),
    amount: integer().notNull(),
    timestamp: instant().notNull(),
    fromUserId: integer().notNull(),
    toUserId: integer().notNull(),
  },
  (table) => [
    foreignKey({
      name: "p2pTransfer_fromUserId_fkey",
      columns: [table.fromUserId],
      foreignColumns: [users.id],
    })
      .onDelete("restrict")
      .onUpdate("cascade"),
    foreignKey({
      name: "p2pTransfer_toUserId_fkey",
      columns: [table.toUserId],
      foreignColumns: [users.id],
    })
      .onDelete("restrict")
      .onUpdate("cascade"),
  ],
);

export const onRampTransactions = pgTable(
  "OnRampTransaction",
  {
    id: serial().primaryKey(),
    status: rampStatus().notNull(),
    token: text().notNull(),
    provider: text().notNull(),
    amount: integer().notNull(),
    startTime: instant().notNull(),
    userId: integer().notNull(),
    failureReason: text(),
  },
  (table) => [
    uniqueIndex("OnRampTransaction_token_key").on(table.token),
    index("OnRampTransaction_userId_startTime_idx").on(
      table.userId,
      table.startTime.desc().nullsFirst(),
    ),
    index("OnRampTransaction_status_startTime_idx").on(
      table.status,
      table.startTime,
    ),
    foreignKey({
      name: "OnRampTransaction_userId_fkey",
      columns: [table.userId],
      foreignColumns: [users.id],
    })
      .onDelete("restrict")
      .onUpdate("cascade"),
  ],
);

export const merchants = pgTable(
  "Merchant",
  {
    id: serial().primaryKey(),
    email: text().notNull(),
    name: text(),
    password: text().notNull(),
    balance: integer().notNull().default(0),
    locked: integer().notNull().default(0),
  },
  (table) => [
    uniqueIndex("Merchant_email_key").on(table.email),
    check(
      "Merchant_non_negative",
      sql`${table.balance} >= 0 AND ${table.locked} >= 0`,
    ),
  ],
);

export const offRampTransactions = pgTable(
  "OffRampTransaction",
  {
    id: serial().primaryKey(),
    status: rampStatus().notNull().default("Processing"),
    reference: text().notNull(),
    accountNumber: text().notNull(),
    amount: integer().notNull(),
    startTime: createdNow(),
    failureReason: text(),
    userId: integer(),
    merchantId: integer(),
  },
  (table) => [
    uniqueIndex("OffRampTransaction_reference_key").on(table.reference),
    index("OffRampTransaction_userId_startTime_idx").on(
      table.userId,
      table.startTime.desc().nullsFirst(),
    ),
    index("OffRampTransaction_merchantId_startTime_idx").on(
      table.merchantId,
      table.startTime.desc().nullsFirst(),
    ),
    index("OffRampTransaction_status_startTime_idx").on(
      table.status,
      table.startTime,
    ),
    foreignKey({
      name: "OffRampTransaction_userId_fkey",
      columns: [table.userId],
      foreignColumns: [users.id],
    })
      .onDelete("restrict")
      .onUpdate("cascade"),
    foreignKey({
      name: "OffRampTransaction_merchantId_fkey",
      columns: [table.merchantId],
      foreignColumns: [merchants.id],
    })
      .onDelete("restrict")
      .onUpdate("cascade"),
    check(
      "OffRampTransaction_one_owner",
      sql`num_nonnulls(${table.userId}, ${table.merchantId}) = 1`,
    ),
  ],
);

export const paymentRequests = pgTable(
  "PaymentRequest",
  {
    id: id(),
    merchantId: integer().notNull(),
    amount: integer().notNull(),
    description: text().notNull(),
    status: paymentRequestStatus().notNull().default("Open"),
    payerId: integer(),
    createdAt: createdNow(),
  },
  (table) => [
    index("PaymentRequest_merchantId_createdAt_idx").on(
      table.merchantId,
      table.createdAt.desc().nullsFirst(),
    ),
    foreignKey({
      name: "PaymentRequest_merchantId_fkey",
      columns: [table.merchantId],
      foreignColumns: [merchants.id],
    })
      .onDelete("restrict")
      .onUpdate("cascade"),
    foreignKey({
      name: "PaymentRequest_payerId_fkey",
      columns: [table.payerId],
      foreignColumns: [users.id],
    })
      .onDelete("set null")
      .onUpdate("cascade"),
  ],
);

export const bank = pgSchema("bank");

export const bankPaymentStatus = bank.enum("BankPaymentStatus", [
  "Pending",
  "Approved",
  "Declined",
  "Expired",
]);

export const bankPayoutStatus = bank.enum("BankPayoutStatus", [
  "Settled",
  "Rejected",
]);

export const webhookDeliveryStatus = bank.enum("WebhookDeliveryStatus", [
  "Pending",
  "Delivered",
  "Dead",
]);

export const bankCustomers = bank.table(
  "BankCustomer",
  {
    id: serial().primaryKey(),
    fullName: text().notNull(),
    email: text().notNull(),
    phone: text().notNull(),
    passwordHash: text().notNull(),
    verifiedAt: instant(),
    createdAt: createdNow(),
  },
  (table) => [
    uniqueIndex("BankCustomer_email_key").on(table.email),
    uniqueIndex("BankCustomer_phone_key").on(table.phone),
  ],
);

export const bankAccounts = bank.table(
  "BankAccount",
  {
    id: serial().primaryKey(),
    accountNumber: text().notNull(),
    balance: integer().notNull(),
    customerId: integer().notNull(),
  },
  (table) => [
    uniqueIndex("BankAccount_accountNumber_key").on(table.accountNumber),
    uniqueIndex("BankAccount_customerId_key").on(table.customerId),
    foreignKey({
      name: "BankAccount_customerId_fkey",
      columns: [table.customerId],
      foreignColumns: [bankCustomers.id],
    })
      .onDelete("restrict")
      .onUpdate("cascade"),
    check("BankAccount_non_negative", sql`${table.balance} >= 0`),
  ],
);

export const bankEntries = bank.table(
  "BankEntry",
  {
    id: serial().primaryKey(),
    accountId: integer().notNull(),
    amount: integer().notNull(),
    balanceAfter: integer().notNull(),
    description: text().notNull(),
    createdAt: createdNow(),
  },
  (table) => [
    index("BankEntry_accountId_id_idx").on(
      table.accountId,
      table.id.desc().nullsFirst(),
    ),
    foreignKey({
      name: "BankEntry_accountId_fkey",
      columns: [table.accountId],
      foreignColumns: [bankAccounts.id],
    })
      .onDelete("restrict")
      .onUpdate("cascade"),
  ],
);

export const bankPayments = bank.table(
  "BankPayment",
  {
    id: id(),
    amount: integer().notNull(),
    returnUrl: text().notNull(),
    status: bankPaymentStatus().notNull().default("Pending"),
    expiresAt: instant().notNull(),
    createdAt: createdNow(),
    customerId: integer(),
  },
  (table) => [
    index("BankPayment_status_expiresAt_idx").on(table.status, table.expiresAt),
    foreignKey({
      name: "BankPayment_customerId_fkey",
      columns: [table.customerId],
      foreignColumns: [bankCustomers.id],
    })
      .onDelete("set null")
      .onUpdate("cascade"),
  ],
);

export const bankPayouts = bank.table(
  "BankPayout",
  {
    id: serial().primaryKey(),
    reference: uuid().notNull(),
    accountNumber: text().notNull(),
    amount: integer().notNull(),
    status: bankPayoutStatus().notNull(),
    createdAt: createdNow(),
  },
  (table) => [uniqueIndex("BankPayout_reference_key").on(table.reference)],
);

export const webhookDeliveries = bank.table(
  "WebhookDelivery",
  {
    id: id(),
    reference: uuid().notNull(),
    payload: jsonb().notNull(),
    status: webhookDeliveryStatus().notNull().default("Pending"),
    attempts: integer().notNull().default(0),
    nextAttemptAt: instant().notNull(),
    lastError: text(),
    createdAt: createdNow(),
    traceSession: uuid(),
  },
  (table) => [
    index("WebhookDelivery_status_nextAttemptAt_idx").on(
      table.status,
      table.nextAttemptAt,
    ),
    index("WebhookDelivery_reference_idx").on(table.reference),
  ],
);

export const mailboxMessages = bank.table("MailboxMessage", {
  id: serial().primaryKey(),
  recipient: text().notNull(),
  subject: text().notNull(),
  link: text().notNull(),
  createdAt: createdNow(),
});

export const inspect = pgSchema("inspect");

export const traces = inspect.table(
  "Trace",
  {
    id: serial().primaryKey(),
    session: uuid().notNull(),
    parent: uuid(),
    app: text().notNull(),
    kind: text().$type<TraceKind>().notNull(),
    startedAt: instant().notNull(),
    root: jsonb().$type<CallSpan>().notNull(),
  },
  (table) => [
    index("Trace_session_id_idx").on(table.session, table.id),
    index("Trace_startedAt_idx").on(table.startedAt),
  ],
);

export type Trace = typeof traces.$inferSelect;
export type LedgerEntry = typeof ledgerEntries.$inferSelect;
export type Withdrawal = typeof offRampTransactions.$inferSelect;
export type PaymentRequest = typeof paymentRequests.$inferSelect;
