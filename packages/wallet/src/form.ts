import { parseRupees } from "@repo/shared/money";
import { z, ZodError } from "zod";
import { WalletError } from "./errors";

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
    throw error;
  }
};
