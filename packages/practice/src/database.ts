import { PGlite, types } from "@electric-sql/pglite";
import { SCHEMA_SQL } from "./schema.generated";
import type { Cell, RunResult, Snapshot, StatementResult } from "./types";

const NO_TRANSACTION = "25P01";
const asText = (value: string) => value;

// Drizzle reads these from text, and the result table shows them the way Postgres writes them
const parsers = Object.fromEntries(
  [
    types.INT8,
    types.NUMERIC,
    types.DATE,
    types.TIMESTAMP,
    types.TIMESTAMPTZ,
    types.INTERVAL,
    types.JSON,
    types.JSONB,
  ].map((type) => [type, asText]),
);

const quote = (name: string) =>
  name
    .split(".")
    .map((part) => `"${part}"`)
    .join(".");

const loadTable = async (
  database: PGlite,
  { name, rows }: Snapshot["tables"][number],
) => {
  if (!rows.length) return;
  const table = quote(name);
  await database.query(
    `INSERT INTO ${table} SELECT * FROM json_populate_recordset(NULL::${table}, $1)`,
    [rows],
  );
  if (rows[0] && "id" in rows[0] && typeof rows[0].id === "number") {
    await database.query(
      `SELECT setval(pg_get_serial_sequence($1, 'id'), (SELECT max(id) FROM ${table}))`,
      [table],
    );
  }
};

/** A Postgres that lives in memory and holds a copy of someone's real rows */
export const createDatabase = async ({ tables }: Snapshot) => {
  const database = await PGlite.create({ parsers });
  await database.exec(SCHEMA_SQL);
  await database.exec("DROP SCHEMA inspect CASCADE; SET TIME ZONE 'UTC'");
  for (const table of tables) await loadTable(database, table);
  return database;
};

const toCell = (value: unknown): Cell => {
  if (value === null || value === undefined) return null;
  if (["string", "number", "boolean"].includes(typeof value)) {
    return value as Cell;
  }
  return JSON.stringify(value);
};

/** Rolls back whatever is still open, and tells whether there was anything */
const endTransaction = async (database: PGlite) => {
  let wasOpen = true;
  await database.exec("ROLLBACK", {
    onNotice: ({ code }) => {
      if (code === NO_TRANSACTION) wasOpen = false;
    },
  });
  return wasOpen;
};

const toStatement = ({
  command = "",
  fields,
  rows,
  rowCount = 0,
}: Awaited<ReturnType<PGlite["exec"]>>[number]): StatementResult => ({
  command,
  columns: fields.map(({ name }) => name),
  rows: (rows as unknown as unknown[][]).map((row) => row.map(toCell)),
  rowCount,
});

const toSqlError = (error: unknown) => {
  const { message, hint, position } = error as {
    message: string;
    hint?: string;
    position?: string;
  };
  return { message, hint, position: position ? Number(position) : undefined };
};

export const runSql = async (
  database: PGlite,
  sql: string,
): Promise<RunResult> => {
  const startedAt = performance.now();
  const elapsed = () => Math.round((performance.now() - startedAt) * 10) / 10;
  try {
    const results = await database.exec(sql, { rowMode: "array" });
    const durationMs = elapsed();
    return {
      ok: true,
      statements: results.map(toStatement),
      wasUndone: await endTransaction(database),
      durationMs,
    };
  } catch (error) {
    const durationMs = elapsed();
    await endTransaction(database);
    return { ok: false, error: toSqlError(error), durationMs };
  }
};
