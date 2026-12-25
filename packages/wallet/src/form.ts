import { withoutValues } from "@repo/db/errors";
import type { BankClient } from "@repo/shared/bank-client";
import { BANK_NAME } from "@repo/shared/bank-name";
import {
  accountNumberSchema,
  type CreatePayout,
} from "@repo/shared/bank-contract";
import { formatPaise, parseRupees } from "@repo/shared/money";
import { traced } from "@repo/trace";
import { z, ZodError } from "zod";
import { WalletError } from "./errors";
import { submitWithdrawal } from "./withdrawals";

export const rupeesSchema = z.string().transform((value, context) => {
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

export const withdrawalSchema = z.object({
  amount: rupeesSchema,
  accountNumber: accountNumberSchema,
});

export const reportErrors = async <T>(
  action: () => Promise<T>,
): Promise<T | { error: string }> => {
  try {
    return await action();
  } catch (error) {
    if (error instanceof WalletError) return { error: error.message };
    if (error instanceof ZodError) {
      return { error: error.issues[0]?.message ?? "Check the form" };
    }
    throw withoutValues(error);
  }
};

export const sendToBank = traced(
  "sendToBank",
  "Sends a withdrawal to the bank and explains the result",
  async (bank: BankClient, withdrawal: CreatePayout) => {
    const amount = formatPaise(withdrawal.amount);
    // The reconciler resubmits withdrawals that did not reach the bank
    const result = await submitWithdrawal(bank, withdrawal).catch(
      (error: unknown) => {
        console.error(withoutValues(error));
        return "unreachable" as const;
      },
    );
    if (result === "rejected") {
      return {
        error: `${BANK_NAME} rejected this withdrawal. Your money is back in your balance.`,
      };
    }
    if (result === "unreachable") {
      return {
        success: `${BANK_NAME} is not responding. ${amount} is on hold and will be sent automatically, so there is no need to try again.`,
      };
    }
    return { success: `${amount} is on its way to your bank account` };
  },
);
