import { db } from "@repo/db/client";
import type { CreatePayment } from "@repo/shared/bank-contract";
import { z } from "zod";
import { config } from "../config";
import { HttpError } from "../errors";
import { postToAccount } from "./accounts";
import { enqueueEvent } from "./outbox";

export const paymentIdSchema = z.uuid("This payment does not exist");

const PAYMENT_LIFETIME_MS = 15 * 60_000;

export const createPayment = async (payment: CreatePayment) => {
  const { id } = await db.bankPayment.create({
    data: {
      ...payment,
      expiresAt: new Date(Date.now() + PAYMENT_LIFETIME_MS),
    },
  });
  return { id, checkoutUrl: `${config.appUrl}/pay/${id}` };
};

export const getPayment = async (id: string) => {
  const payment = await db.bankPayment.findUnique({
    where: { id },
    select: {
      id: true,
      amount: true,
      status: true,
      returnUrl: true,
      expiresAt: true,
    },
  });
  if (!payment) throw new HttpError(404, "This payment does not exist");
  return payment;
};

const openPayment = (id: string) => ({
  id,
  status: "Pending" as const,
  expiresAt: { gt: new Date() },
});

const closedPayment = () =>
  new HttpError(409, "This payment is no longer open");

export const approvePayment = (id: string, customerId: number) =>
  db.$transaction(async (tx) => {
    const [payment] = await tx.bankPayment.updateManyAndReturn({
      where: openPayment(id),
      data: { status: "Approved", customerId },
    });
    if (!payment) throw closedPayment();
    const { amount, returnUrl } = payment;
    if (
      !(await postToAccount(tx, { customerId }, -amount, "To PaySim Wallet"))
    ) {
      throw new HttpError(422, "Your account balance is too low");
    }
    await enqueueEvent(tx, {
      type: "payment.captured",
      data: { reference: id, amount },
    });
    return { returnUrl };
  });

export const declinePayment = (id: string, customerId: number) =>
  db.$transaction(async (tx) => {
    const [payment] = await tx.bankPayment.updateManyAndReturn({
      where: openPayment(id),
      data: { status: "Declined", customerId },
    });
    if (!payment) throw closedPayment();
    const { amount, returnUrl } = payment;
    await enqueueEvent(tx, {
      type: "payment.failed",
      data: { reference: id, amount, reason: "Declined at the bank" },
    });
    return { returnUrl };
  });

export const expirePayments = () =>
  db.$transaction(async (tx) => {
    const expired = await tx.bankPayment.updateManyAndReturn({
      where: { status: "Pending", expiresAt: { lte: new Date() } },
      data: { status: "Expired" },
      select: { id: true, amount: true },
    });
    for (const { id, amount } of expired) {
      await enqueueEvent(tx, {
        type: "payment.failed",
        data: { reference: id, amount, reason: "Not approved in time" },
      });
    }
  });

export const nextPaymentExpiry = async () => {
  const next = await db.bankPayment.findFirst({
    where: { status: "Pending" },
    orderBy: { expiresAt: "asc" },
    select: { expiresAt: true },
  });
  return next?.expiresAt;
};
