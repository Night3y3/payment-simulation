import { db } from "@repo/db/client";
import { createBankClient } from "@repo/shared/bank-client";
import { app } from "./app";
import { config } from "./config";
import { startReconciler } from "./reconciler";

const server = app.listen(config.port, (error) => {
  if (error) throw error;
  console.log(`Webhook handler listening on port ${config.port}`);
});
const reconciler = startReconciler(
  createBankClient(config.bankApiUrl, config.bankApiKey),
);

const shutdown = () => {
  clearInterval(reconciler);
  server.close(() => db.$disconnect());
};

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
