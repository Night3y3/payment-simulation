import { defineConfig, devices } from "@playwright/test";

const requireUrl = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
};

const healthUrl = (name: string) =>
  new URL("/health", requireUrl(name)).toString();

const servers = {
  "merchant-app": `${requireUrl("MERCHANT_APP_URL")}/signin`,
  "user-app": `${requireUrl("USER_APP_URL")}/signin`,
  "bank-be": healthUrl("BANK_API_URL"),
  "webhook-handler": healthUrl("WALLET_WEBHOOK_URL"),
  "bank-fe": requireUrl("BANK_APP_URL"),
};

export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  expect: { timeout: 15_000 },
  use: { ...devices["Desktop Chrome"], trace: "retain-on-failure" },
  webServer: Object.entries(servers).map(([workspace, url]) => ({
    command: `bun run --filter ${workspace} start`,
    cwd: "..",
    url,
    reuseExistingServer: !process.env.CI,
  })),
});
