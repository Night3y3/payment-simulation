"use server";

import { hashPassword, newPasswordSchema } from "@repo/auth/password";
import { formatPaise } from "@repo/shared/money";
import type { FormValues } from "@repo/ui/action-form";
import {
  cancelPaymentRequest,
  createPaymentRequest,
  registerMerchant,
  requestWithdrawal,
} from "@repo/wallet";
import {
  reportErrors,
  rupeesSchema,
  sendToBank,
  withdrawalSchema,
} from "@repo/wallet/form";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMerchant } from "./auth";
import { bank } from "./bank";
import { recordAction } from "./recorder";

const signUpSchema = z.object({
  name: z.string().trim().min(1, "Enter your business name").max(80),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email")),
  password: newPasswordSchema,
});
const paymentRequestSchema = z.object({
  amount: rupeesSchema,
  description: z.string().trim().min(1, "Say what the payment is for").max(80),
});

export const signUp = recordAction(
  "Register business",
  async (values: FormValues) =>
    reportErrors(async () => {
      const { password, ...details } = signUpSchema.parse(values);
      await registerMerchant({
        ...details,
        passwordHash: await hashPassword(password),
      });
      return { redirectTo: "/signin?created=1" };
    }),
);

export const requestPayment = recordAction(
  "Create request",
  async (values: FormValues) => {
    const merchant = await requireMerchant();
    return reportErrors(async () => {
      const request = paymentRequestSchema.parse(values);
      await createPaymentRequest({ merchantId: merchant.id, ...request });
      revalidatePath("/");
      return { success: `Request for ${formatPaise(request.amount)} created` };
    });
  },
);

export const cancelRequest = recordAction(
  "Cancel request",
  async (id: string) => {
    const merchant = await requireMerchant();
    return reportErrors(async () => {
      await cancelPaymentRequest(merchant.id, z.uuid().parse(id));
      revalidatePath("/");
      return {};
    });
  },
);

export const withdraw = recordAction(
  "Withdraw to bank",
  async (values: FormValues) => {
    const merchant = await requireMerchant();
    return reportErrors(async () => {
      const withdrawal = await requestWithdrawal({
        merchantId: merchant.id,
        ...withdrawalSchema.parse(values),
      });
      const result = await sendToBank(bank, withdrawal);
      revalidatePath("/", "layout");
      return result;
    });
  },
);
