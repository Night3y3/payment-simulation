import * as schema from "@repo/db/schema";
import { is } from "drizzle-orm";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import { expect, it } from "vitest";
import { TABLE_PURPOSES } from "../src/table-purposes";
import { rowsQuery } from "../src/table-sql";

it("says what every table is for", () => {
  const names = Object.values(schema)
    .filter((value) => is(value, PgTable))
    .map((table) => getTableConfig(table))
    .filter((table) => table.schema !== "inspect")
    .map(({ name }) => name);
  expect(Object.keys(TABLE_PURPOSES).sort()).toEqual(names.sort());
});

it.each([
  [
    "public",
    "LedgerEntry",
    "integer",
    'SELECT * FROM "LedgerEntry" ORDER BY "id" DESC LIMIT 20;',
  ],
  [
    "bank",
    "BankPayment",
    "uuid",
    'SELECT * FROM bank."BankPayment" ORDER BY "createdAt" DESC LIMIT 20;',
  ],
])("shows the newest rows of %s.%s", (schemaName, name, type, sql) => {
  const columns = [{ name: "id", type, isKey: true }];
  expect(rowsQuery({ schema: schemaName, name, columns })).toBe(sql);
});
