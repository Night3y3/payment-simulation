"use server";

import { hashPassword, newPasswordSchema } from "@repo/auth/password";
import { accountNumberSchema } from "@repo/shared/bank-contract";
import { formatPaise, parseRupees } from "@repo/shared/money";
import type { ActionResult, FormValues } from "@repo/ui/action-form";
import {
  openDeposit,
  registerUser,
  requestWithdrawal,
  submitWithdrawal,
  transfer,
  WalletError,
} from "@repo/wallet";
import { revalidatePath } from "next/cache";
import { z, ZodError } from "zod";
import { requireUser } from "./auth";
import { bank, BANK_NAME, DEPOSIT_RETURN_URL } from "./bank";

const phoneNumber = z.string().regex(/^\d{10}$/, "Enter a 10-digit number");

const rupees = z.string().transform((value, context) => {
  const paise = parseRupees(value);
  if (paise === null) {
    context.addIssue({
      code: "custom",
      message: "Enter an amount between ₹0.01 and ₹1,00,000",
    });
    return z.NEVER;
  }
  return paise;
});

const signUpSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(80),
  number: phoneNumber,
  password: newPasswordSchema,
});
const depositSchema = z.object({ amount: rupees });
const withdrawalSchema = z.object({
  amount: rupees,
  accountNumber: accountNumberSchema,
});
const transferSchema = z.object({ amount: rupees, toNumber: phoneNumber });

const run = async (
  action: () => Promise<ActionResult>,
): Promise<ActionResult> => {
  try {
    return await action();
  } catch (error) {
    if (error instanceof WalletError) return { error: error.message };
    if (error instanceof ZodError) return { error: error.issues[0]?.message };
    throw error;
  }
};

export const signUp = async (values: FormValues) =>
  run(async () => {
    const { password, ...details } = signUpSchema.parse(values);
    await registerUser({
      ...details,
      passwordHash: await hashPassword(password),
    });
    return { redirectTo: "/signin?created=1" };
  });

export const addMoney = async (values: FormValues) => {
  const user = await requireUser("/transfer");
  return run(async () => {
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
  return run(async () => {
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
  return run(async () => {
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
