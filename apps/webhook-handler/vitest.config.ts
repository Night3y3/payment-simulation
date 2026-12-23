import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    env: {
      BANK_API_KEY: "test-api-key-0123456789",
      BANK_API_URL: "http://localhost:3002",
      BANK_WEBHOOK_SECRET: "test-webhook-secret-0123456789",
      WALLET_WEBHOOK_URL: "http://localhost:3003/webhooks/bank",
    },
  },
});
