import { z } from "zod";

const environment = z
  .object({
    BANK_API_KEY: z.string().min(16),
    BANK_API_URL: z.string().url(),
    BANK_WEBHOOK_SECRET: z.string().min(16),
    WALLET_WEBHOOK_URL: z.string().url(),
  })
  .parse(process.env);

const webhookUrl = new URL(environment.WALLET_WEBHOOK_URL);

export const config = {
  bankApiKey: environment.BANK_API_KEY,
  bankApiUrl: environment.BANK_API_URL,
  path: webhookUrl.pathname,
  port: Number(webhookUrl.port || 80),
  webhookSecret: environment.BANK_WEBHOOK_SECRET,
};
