import { describe, expect, it } from "vitest";
import { describeParams, HIDDEN_VALUE, toLiteral } from "../src/sql";

const names = (sql: string, count: number) =>
  describeParams(sql, Array(count).fill(1)).map(({ name }) => name);

describe("describeParams", () => {
  it.each([
    [
      'insert into "User" ("id", "name", "number") values (default, $1, $2) returning "id"',
      ["name", "number"],
    ],
    [
      'insert into "T" ("a", "b") values ($1, $2), ($3, default) on conflict ("a") do nothing',
      ["a", "b", "a"],
    ],
    [
      'update "Balance" set "amount" = "Balance"."amount" + $1, "locked" = $2 where ("Balance"."userId" = $3 and "Balance"."amount" >= $4)',
      ["amount", "locked", "userId", "amount"],
    ],
    [
      'select "id" from "User" where ("User"."id" = $1 or "User"."number" in ($2, $3)) order by "User"."id" desc limit $4',
      ["id", "number", "number", "limit"],
    ],
    ["select to_regclass($1)", ["value"]],
  ])("names the values in %s", (sql, expected) => {
    expect(names(sql, expected.length)).toEqual(expected);
  });

  it("is not confused by a placeholder inside text", () => {
    expect(names(`select '$2' where "a" = $1`, 1)).toEqual(["a"]);
  });

  it("hides the session that can read the recordings", () => {
    const [param] = describeParams(
      'insert into "bank"."WebhookDelivery" ("traceSession") values ($1)',
      ["5f0c9f0e"],
    );
    expect(param?.value).toBe(HIDDEN_VALUE);
  });

  it("hides passwords by name and hashes by shape", () => {
    const params = describeParams(
      'insert into "User" ("password", "name") values ($1, $2)',
      ["secret", "$2b$10$abcdefghijklmnopqrstuv"],
    );
    expect(params.map(({ value }) => value)).toEqual([
      HIDDEN_VALUE,
      HIDDEN_VALUE,
    ]);
  });
});

it("writes values as SQL literals", () => {
  expect(["O'Brien", 5, null, true].map(toLiteral)).toEqual([
    "'O''Brien'",
    "5",
    "null",
    "true",
  ]);
});
