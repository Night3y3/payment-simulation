import type * as schema from "@repo/db/schema";
import type { PgTable } from "drizzle-orm/pg-core";

type Schema = typeof schema;
type TableName = {
  [Key in keyof Schema]: Schema[Key] extends PgTable
    ? Schema[Key]["_"]["name"]
    : never;
}[keyof Schema];

export const TABLE_PURPOSES: Record<string, string> = {
  User: "People with a wallet, one row each.",
  Balance: "What each wallet holds now, both free to spend and on hold.",
  LedgerEntry: "Every change to a wallet balance, one row each. Never edited.",
  p2pTransfer: "Money one person sent to another.",
  OnRampTransaction: "Deposits from the bank into a wallet.",
  OffRampTransaction:
    "Withdrawals to a bank account, by a person or a merchant.",
  Merchant: "Businesses that take payments, with their balance.",
  PaymentRequest: "What a merchant asked to be paid, and who paid it.",
  BankCustomer: "People with an account at the bank.",
  BankAccount: "Each customer's account number and what is in it.",
  BankEntry: "Every change to a bank account, one row each. Never edited.",
  BankPayment: "Deposits waiting for the customer's approval, or decided.",
  BankPayout: "Withdrawals the bank was asked to pay, and whether it did.",
  WebhookDelivery:
    "Messages from the bank to the wallet, retried until they arrive.",
  MailboxMessage: "Emails in the bank's simulated inbox.",
} satisfies Record<Exclude<TableName, "Trace">, string>;
