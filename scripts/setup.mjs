import { execSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const run = (command) => execSync(command, { stdio: "inherit" });

if (!existsSync(".env")) {
  const env = readFileSync(".env.example", "utf8").replaceAll("change-me", () =>
    randomBytes(32).toString("hex"),
  );
  writeFileSync(".env", env, { mode: 0o600 });
}

if (!process.argv.includes("--skip-docker")) {
  run("docker compose up -d --wait");
}
run("bun run db:migrate");
run("bun run db:seed");
