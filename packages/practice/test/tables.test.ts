import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";
import { listTables } from "../src/connect";
import { createDatabase } from "../src/database";
import type { Table } from "../src/types";

let database: PGlite;
let tables: Table[];

beforeAll(async () => {
  database = await createDatabase({
    owner: { app: "wallet", userId: 1 },
    tables: [],
  });
  tables = await listTables(
    async (sql) =>
      (await database.query<unknown[]>(sql, [], { rowMode: "array" })).rows,
  );
}, 30_000);

afterAll(() => database.close());

const columnOf = (table: string, column: string) =>
  tables
    .find(({ name }) => name === table)
    ?.columns.find(({ name }) => name === column);

it("lists the app's tables before the bank's, and nothing else", () => {
  expect([...new Set(tables.map(({ schema }) => schema))]).toEqual([
    "public",
    "bank",
  ]);
});

it("marks one primary key in every table", () => {
  for (const { columns } of tables) {
    expect(columns.filter(({ isKey }) => isKey)).toMatchObject([
      { name: "id" },
    ]);
  }
});

it("knows what a column links to and which values it accepts", () => {
  expect(columnOf("LedgerEntry", "userId")).toEqual({
    name: "userId",
    type: "integer",
    isKey: false,
    references: "User.id",
    values: null,
  });
  expect(columnOf("BankEntry", "accountId")?.references).toBe("BankAccount.id");
  expect(columnOf("PaymentRequest", "status")?.values).toEqual([
    "Open",
    "Paid",
    "Cancelled",
  ]);
});
