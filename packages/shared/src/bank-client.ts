import { traced, traceHeaders } from "@repo/trace";
import {
  paymentCreatedSchema,
  type CreatePayment,
  type CreatePayout,
} from "./bank-contract";

const REQUEST_TIMEOUT_MS = 5_000;

export const createBankClient = (baseUrl: string, apiKey: string) => {
  const post = (path: string, body: object) =>
    fetch(new URL(`/api/gateway/${path}`, baseUrl), {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
        ...traceHeaders(),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

  return {
    createPayment: traced(
      "bank.createPayment",
      "Asks the bank for a payment over HTTP",
      async (payment: CreatePayment) => {
        const response = await post("payments", payment);
        if (!response.ok) {
          throw new Error(`Bank answered with HTTP ${response.status}`);
        }
        return paymentCreatedSchema.parse(await response.json());
      },
    ),

    resendPaymentEvents: async (id: string) => {
      const response = await post(`payments/${id}/resend-events`, {});
      if (!response.ok) {
        throw new Error(`Bank answered with HTTP ${response.status}`);
      }
    },

    submitPayout: traced(
      "bank.submitPayout",
      "Asks the bank for a payout over HTTP",
      async (payout: CreatePayout) => {
        const response = await post("payouts", payout);
        if (response.ok) return "accepted";
        if (response.status === 400) return "rejected";
        throw new Error(`Bank answered with HTTP ${response.status}`);
      },
    ),
  };
};

export type BankClient = ReturnType<typeof createBankClient>;

export const createBankClientFromEnv = () => {
  const { BANK_API_URL, BANK_API_KEY } = process.env;
  if (!BANK_API_URL || !BANK_API_KEY) {
    throw new Error("BANK_API_URL and BANK_API_KEY must be set");
  }
  return createBankClient(BANK_API_URL, BANK_API_KEY);
};
