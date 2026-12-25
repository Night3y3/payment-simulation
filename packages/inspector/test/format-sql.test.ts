import type { QuerySpan } from "@repo/trace/types";
import { describe, expect, it } from "vitest";
import {
  describeQuery,
  describeRows,
  groupTransactions,
} from "../src/describe-query";
import { fillParams, formatSql, toText } from "../src/format-sql";

const query = (sql: string, rows: number | null = 1): QuerySpan => ({
  kind: "query",
  sql,
  rows,
  params: [],
  startMs: 0,
  durationMs: 1,
});

describe("formatSql", () => {
  it("puts each clause and condition on its own line", () => {
    const sql =
      'select "id" from "User" where ("User"."id" = $1 and "name" = $2) order by "id" desc limit $3';
    expect(toText(formatSql(sql))).toBe(
      [
        'select "id"',
        'from "User"',
        'where ("User"."id" = $1',
        '  and "name" = $2)',
        'order by "id" desc',
        "limit $3",
      ].join("\n"),
    );
  });

  it("indents a subquery", () => {
    const sql =
      'update "T" set "a" = $1 where "T"."id" in (select "id" from "T" limit $2 for update skip locked) returning "id"';
    expect(toText(formatSql(sql))).toBe(
      [
        'update "T"',
        'set "a" = $1',
        'where "T"."id" in (',
        '  select "id"',
        '  from "T"',
        "  limit $2",
        "  for update skip locked",
        ")",
        'returning "id"',
      ].join("\n"),
    );
  });

  it("lines up the columns being set", () => {
    expect(toText(formatSql('update "T" set "a" = $1, "b" = $2'))).toBe(
      ['update "T"', 'set "a" = $1,', '    "b" = $2'].join("\n"),
    );
  });

  it("changes only the spacing", () => {
    const sql =
      'insert into "bank"."T" ("a", "from") values (default, $1) on conflict ("a") do nothing returning "a"';
    const withoutSpaces = (text: string) => text.replace(/\s/g, "");
    expect(withoutSpaces(toText(formatSql(sql)))).toBe(withoutSpaces(sql));
  });

  it("fills in values without mixing up $1 and $10", () => {
    const sql = `select ${Array.from({ length: 10 }, (_, i) => `$${i + 1}`).join(", ")}`;
    const params = Array.from({ length: 10 }, (_, i) => ({
      name: "value",
      value: i === 9 ? "$1's" : i,
    }));
    expect(toText(fillParams(formatSql(sql), params))).toBe(
      "select 0, 1, 2, 3, 4, 5, 6, 7, 8, '$1''s'",
    );
  });
});

describe("describeQuery", () => {
  it.each([
    ['select "id", "from" from "User" where 1', "Read User"],
    ['insert into "bank"."BankEntry" ("a") values ($1)', "Add to BankEntry"],
    [
      'update "bank"."WebhookDelivery" set "a" = $1 where "id" in (select "id" from "X")',
      "Change WebhookDelivery",
    ],
    ['delete from "T"', "Delete from T"],
    ["select 1", "Run a query"],
  ])("%s", (sql, title) => {
    expect(describeQuery(sql)).toBe(title);
  });

  it("says when nothing matched", () => {
    expect(describeRows(query("update x", 0))).toBe("nothing changed");
    expect(describeRows(query("select x", 2))).toBe("2 rows found");
  });
});

it("groups a transaction and says whether it was saved", () => {
  const steps = groupTransactions(
    [
      "select a",
      "begin",
      "update b",
      "commit",
      "begin",
      "update c",
      "rollback",
    ].map((sql) => query(sql)),
  );
  expect(steps).toMatchObject([
    { sql: "select a" },
    { outcome: "saved", queries: [{ sql: "update b" }] },
    { outcome: "undone", queries: [{ sql: "update c" }] },
  ]);
});
