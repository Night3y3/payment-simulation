import { db } from "@repo/db/client";
import { app } from "./app";
import { config } from "./config";
import { startScheduler, stopScheduler } from "./scheduler";

const server = app.listen(config.port, (error) => {
  if (error) throw error;
  console.log(`Bank API listening on port ${config.port}`);
  startScheduler();
});

const shutdown = () =>
  server.close(async () => {
    await stopScheduler();
    await db.$disconnect();
  });

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
