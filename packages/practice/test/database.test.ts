import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createDatabase, runSql } from "../src/database";
import type { Snapshot } from "../src/types";

const snapshot: Snapshot = {
  owner: { app: "wallet", userId: 7 },
  tables: [
    {
      name: "User",
      rows: [{ id: 7, name: "Asha", number: "9", password: "[hidden]" }],
    },
    {
      name: "Balance",
      rows: [{ id: 3, userId: 7, amount: 500, locked: 0 }],
    },
    {
      name: "bank.WebhookDelivery",
      rows: [
        {
          id: "7d1a0cf0-a226-4da3-9499-fcae1dc0169e",
          reference: "09dc9917-9f75-4010-a59a-eb96a2b9e393",
          payload: { type: "payment.captured" },
          status: "Pending",
          attempts: 0,
          nextAttemptAt: "2026-12-25T08:59:29.020Z",
          createdAt: "2026-12-25T08:59:29.020Z",
        },
      ],
    },
  ],
};

let database: PGlite;
const run = (sql: string) => runSql(database, sql);
const rowsOf = async (sql: string) => {
  const result = await run(sql);
  if (!result.ok) throw new Error(result.error.message);
  return result.statements.at(-1)?.rows;
};

beforeAll(async () => {
  database = await createDatabase(snapshot);
}, 30_000);

afterAll(() => database.close());

it("holds the real rows, and new rows get the next id", async () => {
  expect(await rowsOf(`SELECT "name" FROM "User"`)).toEqual([["Asha"]]);
  expect(
    await rowsOf(
      `INSERT INTO "User" ("number", "password") VALUES ('8', 'x') RETURNING "id"`,
    ),
  ).toEqual([[8]]);
});

it("shows dates, JSON and empty values as Postgres writes them", async () => {
  expect(
    await rowsOf(
      `SELECT "nextAttemptAt", "payload", "lastError" FROM bank."WebhookDelivery"`,
    ),
  ).toEqual([["2026-12-25 08:59:29.02", '{"type": "payment.captured"}', null]]);
});

it("does not have the inspector's own table", async () => {
  expect(await rowsOf(`SELECT to_regclass('inspect."Trace"')`)).toEqual([
    [null],
  ]);
});

it("undoes everything in a run when one statement fails", async () => {
  const sql = `UPDATE "Balance" SET "amount" = 1; SELECT nope`;
  expect(await run(sql)).toMatchObject({
    ok: false,
    error: { position: sql.indexOf("nope") + 1 },
  });
  expect(await rowsOf(`SELECT "amount" FROM "Balance"`)).toEqual([[500]]);
});

it.each([
  [`BEGIN; CHANGE; COMMIT; SELECT nope`, true],
  [`BEGIN; CHANGE; COMMIT; BEGIN; SELECT 1`, true],
  [`WITH x AS (CHANGE RETURNING *) SELECT * FROM x`, true],
  [`BEGIN; CHANGE; SELECT nope`, false],
  [`BEGIN; CHANGE; ROLLBACK`, false],
  [`SELECT * FROM "User"; SHOW ALL`, false],
])("knows whether something was saved: %s", async (sql, wasSaved) => {
  const change = `UPDATE "User" SET "name" = 'Changed' WHERE "id" = 8`;
  expect(await run(sql.replace("CHANGE", change))).toMatchObject({ wasSaved });
});

it("keeps the checks of the real tables", async () => {
  const result = await run(`UPDATE "Balance" SET "amount" = -1`);
  expect(!result.ok && result.error.message).toContain("Balance_non_negative");
});

it("undoes a transaction that was not ended, and keeps one that was", async () => {
  const change = `BEGIN; UPDATE "Balance" SET "amount" = 900;`;
  expect(await run(change)).toMatchObject({ ok: true, wasUndone: true });
  expect(await rowsOf(`SELECT "amount" FROM "Balance"`)).toEqual([[500]]);
  expect(await run(`${change} COMMIT`)).toMatchObject({ wasUndone: false });
  expect(await rowsOf(`SELECT "amount" FROM "Balance"`)).toEqual([[900]]);
});

it("works again after a transaction that failed", async () => {
  await run(`BEGIN; SELECT nope`);
  expect(await rowsOf("SELECT 1")).toEqual([[1]]);
});
