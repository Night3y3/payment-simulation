import { execSync } from "node:child_process";

const env = { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL };
if (!env.DATABASE_URL) throw new Error("TEST_DATABASE_URL is not set");

for (const command of ["bun run db:migrate", "turbo run test"]) {
  execSync(command, { stdio: "inherit", env });
}
