"use server";

import { hashPassword, newPasswordSchema } from "@repo/auth/password";
import { BANK_NAME } from "@repo/shared/bank-contract";
import { formatPaise } from "@repo/shared/money";
import type { FormValues } from "@repo/ui/action-form";
import {
  openDeposit,
  payPaymentRequest,
  registerUser,
  requestWithdrawal,
  transfer,
  WalletError,
} from "@repo/wallet";
import {
  reportErrors,
  rupeesSchema,
  sendToBank,
  withdrawalSchema,
} from "@repo/wallet/form";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "./auth";
import { bank, DEPOSIT_RETURN_URL } from "./bank";
import { recordAction } from "./recorder";

const phoneNumber = z.string().regex(/^\d{10}$/, "Enter a 10-digit number");

const signUpSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(80),
  number: phoneNumber,
  password: newPasswordSchema,
});
const depositSchema = z.object({ amount: rupeesSchema });
const transferSchema = z.object({
  amount: rupeesSchema,
  toNumber: phoneNumber,
});

export const signUp = recordAction(
  "Create wallet",
  async (values: FormValues) =>
    reportErrors(async () => {
      const { password, ...details } = signUpSchema.parse(values);
      await registerUser({
        ...details,
        passwordHash: await hashPassword(password),
      });
      return { redirectTo: "/signin?created=1" };
    }),
);

export const addMoney = recordAction(
  "Continue to the bank",
  async (values: FormValues) => {
    const user = await requireUser("/transfer");
    return reportErrors(async () => {
      const { amount } = depositSchema.parse(values);
      const payment = await bank
        .createPayment({
          amount,
          returnUrl: DEPOSIT_RETURN_URL,
        })
        .catch(() => {
          throw new WalletError(`${BANK_NAME} is not responding. Try again.`);
        });
      await openDeposit({
        userId: user.id,
        token: payment.id,
        amount,
        provider: BANK_NAME,
      });
      return { redirectTo: payment.checkoutUrl };
    });
  },
);

export const withdraw = recordAction(
  "Withdraw to bank",
  async (values: FormValues) => {
    const user = await requireUser("/transfer");
    return reportErrors(async () => {
      const withdrawal = await requestWithdrawal({
        userId: user.id,
        ...withdrawalSchema.parse(values),
      });
      const result = await sendToBank(bank, withdrawal);
      revalidatePath("/", "layout");
      return result;
    });
  },
);

export const sendMoney = recordAction(
  "Send money",
  async (values: FormValues) => {
    const user = await requireUser("/p2p");
    return reportErrors(async () => {
      const { amount, toNumber } = transferSchema.parse(values);
      const { recipient } = await transfer({
        fromUserId: user.id,
        toNumber,
        amount,
      });
      revalidatePath("/", "layout");
      return { success: `Sent ${formatPaise(amount)} to ${recipient}` };
    });
  },
);

export const payRequest = recordAction("Pay a merchant", async (id: string) => {
  const user = await requireUser(`/pay/${id}`);
  return reportErrors(async () => {
    await payPaymentRequest(user.id, z.uuid().parse(id));
    revalidatePath("/", "layout");
    return {};
  });
});
