import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const migrations = join(import.meta.dirname, "../../db/migrations");
const target = join(import.meta.dirname, "../src/schema.generated.ts");

const sql = readdirSync(migrations)
  .filter((file) => file.endsWith(".sql"))
  .sort()
  .map((file) => readFileSync(join(migrations, file), "utf8"))
  .join("\n")
  .replaceAll("--> statement-breakpoint", "");

writeFileSync(
  target,
  `// Generated from packages/db/migrations. Run \`bun run db:generate\` to update it\nexport const SCHEMA_SQL = ${JSON.stringify(sql)};\n`,
);
