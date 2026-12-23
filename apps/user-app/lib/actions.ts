"use server";

import { hashPassword, newPasswordSchema } from "@repo/auth/password";
import { accountNumberSchema } from "@repo/shared/bank-contract";
import { formatPaise } from "@repo/shared/money";
import type { FormValues } from "@repo/ui/action-form";
import {
  openDeposit,
  payPaymentRequest,
  registerUser,
  requestWithdrawal,
  submitWithdrawal,
  transfer,
  WalletError,
} from "@repo/wallet";
import { reportErrors, rupeesSchema } from "@repo/wallet/form";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "./auth";
import { bank, BANK_NAME, DEPOSIT_RETURN_URL } from "./bank";

const phoneNumber = z.string().regex(/^\d{10}$/, "Enter a 10-digit number");

const signUpSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(80),
  number: phoneNumber,
  password: newPasswordSchema,
});
const depositSchema = z.object({ amount: rupeesSchema });
const withdrawalSchema = z.object({
  amount: rupeesSchema,
  accountNumber: accountNumberSchema,
});
const transferSchema = z.object({
  amount: rupeesSchema,
  toNumber: phoneNumber,
});

export const signUp = async (values: FormValues) =>
  reportErrors(async () => {
    const { password, ...details } = signUpSchema.parse(values);
    await registerUser({
      ...details,
      passwordHash: await hashPassword(password),
    });
    return { redirectTo: "/signin?created=1" };
  });

export const addMoney = async (values: FormValues) => {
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
};

export const withdraw = async (values: FormValues) => {
  const user = await requireUser("/transfer");
  return reportErrors(async () => {
    const withdrawal = await requestWithdrawal({
      userId: user.id,
      ...withdrawalSchema.parse(values),
    });
    // The reconciler resubmits withdrawals that did not reach the bank
    const result = await submitWithdrawal(bank, withdrawal).catch(
      console.error,
    );
    revalidatePath("/", "layout");
    if (result === "rejected") {
      return {
        error: `${BANK_NAME} rejected this withdrawal. Your money is back in your wallet.`,
      };
    }
    return {
      success: `${formatPaise(withdrawal.amount)} is on its way to your bank account`,
    };
  });
};

export const sendMoney = async (values: FormValues) => {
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
};

export const payRequest = async (id: string) => {
  const user = await requireUser(`/pay/${id}`);
  return reportErrors(async () => {
    await payPaymentRequest(user.id, z.string().uuid().parse(id));
    revalidatePath("/", "layout");
    return {};
  });
};
