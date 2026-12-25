import { db, requireRow, type Transaction } from "@repo/db/client";
import { bankAccounts, bankPayments } from "@repo/db/schema";
import type { CreatePayment } from "@repo/shared/bank-contract";
import { traced } from "@repo/trace";
import { and, asc, eq, gt, lte } from "drizzle-orm";
import { z } from "zod";
import { config } from "../config";
import { HttpError } from "../errors";
import { postToAccount } from "./accounts";
import { enqueueEvent } from "./outbox";

export const paymentIdSchema = z.uuid("This payment does not exist");

const PAYMENT_LIFETIME_MS = 15 * 60_000;

export const createPayment = traced(
  "createPayment",
  "Saves a payment that waits for approval",
  async (payment: CreatePayment) => {
    const { id } = requireRow(
      await db
        .insert(bankPayments)
        .values({
          ...payment,
          expiresAt: new Date(Date.now() + PAYMENT_LIFETIME_MS),
        })
        .returning({ id: bankPayments.id }),
    );
    return { id, checkoutUrl: `${config.appUrl}/pay/${id}` };
  },
);

export const getPayment = traced(
  "getPayment",
  "Loads one payment",
  async (id: string) => {
    const [payment] = await db
      .select({
        id: bankPayments.id,
        amount: bankPayments.amount,
        status: bankPayments.status,
        returnUrl: bankPayments.returnUrl,
        expiresAt: bankPayments.expiresAt,
      })
      .from(bankPayments)
      .where(eq(bankPayments.id, id));
    if (!payment) throw new HttpError(404, "This payment does not exist");
    return payment;
  },
);

const closePayment = traced(
  "closePayment",
  "Closes the payment, only if it is still open",
  async (
    tx: Transaction,
    id: string,
    change: { status: "Approved" | "Declined"; customerId: number },
  ) => {
    const [payment] = await tx
      .update(bankPayments)
      .set(change)
      .where(
        and(
          eq(bankPayments.id, id),
          eq(bankPayments.status, "Pending"),
          gt(bankPayments.expiresAt, new Date()),
        ),
      )
      .returning({
        amount: bankPayments.amount,
        returnUrl: bankPayments.returnUrl,
      });
    if (!payment) throw new HttpError(409, "This payment is no longer open");
    return payment;
  },
);

export const approvePayment = traced(
  "approvePayment",
  "Takes the money and tells the wallet",
  (id: string, customerId: number) =>
    db.transaction(async (tx) => {
      const { amount, returnUrl } = await closePayment(tx, id, {
        status: "Approved",
        customerId,
      });
      const debited = await postToAccount(
        tx,
        eq(bankAccounts.customerId, customerId),
        -amount,
        "To PaySim Wallet",
      );
      if (!debited) {
        throw new HttpError(422, "Your account balance is too low");
      }
      await enqueueEvent(tx, {
        type: "payment.captured",
        data: { reference: id, amount },
      });
      return { returnUrl };
    }),
);

export const declinePayment = traced(
  "declinePayment",
  "Closes the payment and tells the wallet",
  (id: string, customerId: number) =>
    db.transaction(async (tx) => {
      const { amount, returnUrl } = await closePayment(tx, id, {
        status: "Declined",
        customerId,
      });
      await enqueueEvent(tx, {
        type: "payment.failed",
        data: { reference: id, amount, reason: "Declined at the bank" },
      });
      return { returnUrl };
    }),
);

export const expirePayments = () =>
  db.transaction(async (tx) => {
    const expired = await tx
      .update(bankPayments)
      .set({ status: "Expired" })
      .where(
        and(
          eq(bankPayments.status, "Pending"),
          lte(bankPayments.expiresAt, new Date()),
        ),
      )
      .returning({ id: bankPayments.id, amount: bankPayments.amount });
    for (const { id, amount } of expired) {
      await enqueueEvent(tx, {
        type: "payment.failed",
        data: { reference: id, amount, reason: "Not approved in time" },
      });
    }
  });

export const nextPaymentExpiry = async () => {
  const [next] = await db
    .select({ expiresAt: bankPayments.expiresAt })
    .from(bankPayments)
    .where(eq(bankPayments.status, "Pending"))
    .orderBy(asc(bankPayments.expiresAt))
    .limit(1);
  return next?.expiresAt;
};
