import { z } from "zod";
import { MAX_AMOUNT } from "./money";

export const amountSchema = z.number().int().positive().max(MAX_AMOUNT);

export const accountNumberSchema = z
  .string()
  .regex(/^\d{12}$/, "Enter a 12-digit account number");

export const createPaymentSchema = z.object({
  amount: amountSchema,
  returnUrl: z.string().url(),
});

export const paymentCreatedSchema = z.object({
  id: z.string().uuid(),
  checkoutUrl: z.string().url(),
});

export const createPayoutSchema = z.object({
  reference: z.string().uuid(),
  accountNumber: accountNumberSchema,
  amount: amountSchema,
});

const eventData = z.object({
  reference: z.string().uuid(),
  amount: amountSchema,
});
const failedEventData = eventData.extend({ reason: z.string() });

export const bankEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("payment.captured"), data: eventData }),
  z.object({ type: z.literal("payment.failed"), data: failedEventData }),
  z.object({ type: z.literal("payout.settled"), data: eventData }),
  z.object({ type: z.literal("payout.failed"), data: failedEventData }),
]);

export type CreatePayment = z.infer<typeof createPaymentSchema>;
export type CreatePayout = z.infer<typeof createPayoutSchema>;
export type BankEvent = z.infer<typeof bankEventSchema>;
