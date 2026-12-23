import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    env: {
      BANK_API_KEY: "test-api-key-0123456789",
      BANK_API_URL: "http://localhost:3002",
      BANK_APP_URL: "http://localhost:5173",
      BANK_JWT_SECRET: "test-jwt-secret-0123456789",
      BANK_WEBHOOK_SECRET: "test-webhook-secret-0123456789",
      PAYOUT_SETTLEMENT_DELAY_MS: "0",
      WALLET_WEBHOOK_URL: "http://127.0.0.1:3999/webhooks/bank",
    },
  },
});
