import { z } from "zod";

const environment = z
  .object({
    BANK_API_KEY: z.string().min(16),
    BANK_API_URL: z.string().url(),
    BANK_APP_URL: z.string().url(),
    BANK_JWT_SECRET: z.string().min(16),
    BANK_WEBHOOK_SECRET: z.string().min(16),
    PAYOUT_SETTLEMENT_DELAY_MS: z.coerce.number().int().nonnegative(),
    WALLET_WEBHOOK_URL: z.string().url(),
  })
  .parse(process.env);

export const config = {
  apiKey: environment.BANK_API_KEY,
  appUrl: environment.BANK_APP_URL,
  jwtSecret: environment.BANK_JWT_SECRET,
  payoutSettlementDelayMs: environment.PAYOUT_SETTLEMENT_DELAY_MS,
  port: Number(new URL(environment.BANK_API_URL).port || 80),
  secureCookies: environment.BANK_APP_URL.startsWith("https:"),
  webhookSecret: environment.BANK_WEBHOOK_SECRET,
  webhookUrl: environment.WALLET_WEBHOOK_URL,
};
