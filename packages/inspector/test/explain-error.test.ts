import { expect, it } from "vitest";
import { explainError } from "../src/explain-error";

const tables = [
  {
    schema: "public",
    name: "LedgerEntry",
    columns: [{ name: "balanceAfter", type: "integer" }],
  },
  { schema: "bank", name: "BankEntry", columns: [] },
];

it.each([
  ['relation "ledgerentry" does not exist', '"LedgerEntry"'],
  ['relation "bank.bankentry" does not exist', 'bank."BankEntry"'],
  ['column "balanceafter" does not exist', '"balanceAfter"'],
  ["column l.balanceafter does not exist", '"balanceAfter"'],
])("suggests the quoted name for: %s", (message, name) => {
  expect(explainError({ message }, "", tables).advice).toContain(
    `Write ${name}, with`,
  );
});

it("keeps the hint from Postgres for other errors, and finds the line", () => {
  expect(
    explainError(
      { message: "syntax error", hint: "Try this", position: 10 },
      "select 1\nfrom",
      tables,
    ),
  ).toEqual({ message: "syntax error", advice: "Try this", line: 2 });
});
