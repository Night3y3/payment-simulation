import { before } from "./copies";
import type { Expectation } from "./types";

type Id = number | string;

const newRows = (table: string) =>
  `(SELECT * FROM ${table} WHERE "id" NOT IN (SELECT "id" FROM ${before(table)}))`;

const changeOf = (table: string, column: string, where: string) =>
  `(SELECT sum(n."${column}") FROM ${table} n WHERE ${where}) - (SELECT sum(n."${column}") FROM ${before(table)} n WHERE ${where})`;

const signed = (amount: number) =>
  amount > 0 ? `go up by ${amount}` : `go down by ${-amount}`;

const changedBy = (
  change: string,
  amount: number,
  name: string,
): Expectation => ({
  isMet: `${change} = ${amount}`,
  feedback: amount
    ? `${name} should ${signed(amount)}.`
    : `${name} should stay the same.`,
});

/** `amount` is in paise, like the column */
export const walletChanged = (
  userId: Id,
  { amount, locked = 0 }: { amount: number; locked?: number },
  owner: string,
) => [
  changedBy(
    changeOf(`"Balance"`, "amount", `n."userId" = ${userId}`),
    amount,
    `The "amount" of ${owner} balance`,
  ),
  changedBy(
    changeOf(`"Balance"`, "locked", `n."userId" = ${userId}`),
    locked,
    `The "locked" money of ${owner} balance`,
  ),
];

export const merchantChanged = (
  merchantId: Id,
  { balance, locked = 0 }: { balance: number; locked?: number },
  owner: string,
) => [
  changedBy(
    changeOf(`"Merchant"`, "balance", `n."id" = ${merchantId}`),
    balance,
    `The "balance" of ${owner}`,
  ),
  changedBy(
    changeOf(`"Merchant"`, "locked", `n."id" = ${merchantId}`),
    locked,
    `The "locked" money of ${owner}`,
  ),
];

/** The newest row must agree with the balance, however many rows were added */
const endsAtBalance = (userId: Id, owner: string): Expectation => ({
  isMet: `coalesce((
    SELECT e."balanceAfter" = b."amount" + b."locked"
    FROM ${newRows(`"LedgerEntry"`)} e JOIN "Balance" b USING ("userId")
    WHERE e."userId" = ${userId} ORDER BY e."id" DESC LIMIT 1
  ), true)`,
  feedback: `"balanceAfter" in the new row of ${owner} ledger should be "amount" plus "locked" after the change.`,
});

export const entryAdded = (
  userId: Id,
  { type, amount }: { type: string; amount: number },
  owner: string,
): Expectation[] => [
  {
    isMet: `(SELECT count(*) = 1 AND bool_and("type" = '${type}' AND "amount" = ${amount}) FROM ${newRows(`"LedgerEntry"`)} e WHERE "userId" = ${userId})`,
    feedback: `${owner[0]?.toUpperCase()}${owner.slice(1)} ledger needs exactly one new "${type}" row, with a ${amount > 0 ? "positive" : "negative"} amount of the right size.`,
  },
  endsAtBalance(userId, owner),
];

export const untouched = (
  table: string,
  feedback: string,
  where = "true",
): Expectation => ({
  isMet: `NOT EXISTS (SELECT * FROM ${before(table)} WHERE ${where} EXCEPT SELECT * FROM ${table})`,
  feedback,
});

/** Nobody but these people gets a new balance or a new ledger row, and old rows stay */
export const onlyWalletsOf = (userIds: Id[]): Expectation[] => {
  const isSomeoneElse = `"userId" NOT IN (${userIds.join(", ")})`;
  return [
    untouched(
      `"Balance"`,
      "Another person's balance changed too. Check the WHERE of your UPDATE.",
      isSomeoneElse,
    ),
    {
      isMet: `NOT EXISTS (SELECT * FROM ${newRows(`"LedgerEntry"`)} e WHERE ${isSomeoneElse})`,
      feedback:
        "Another person got a ledger row too. Check the WHERE of your INSERT ... SELECT.",
    },
    untouched(
      `"LedgerEntry"`,
      "An old ledger row was changed or removed. A ledger only grows, so correct it with a new row.",
    ),
  ];
};

export const oneNewRow = (
  table: string,
  where: string,
  feedback: string,
): Expectation => ({
  isMet: `(SELECT count(*) = 1 AND bool_and(${where}) FROM ${newRows(table)} n)`,
  feedback,
});

export const noNewRows = (table: string, feedback: string): Expectation => ({
  isMet: `NOT EXISTS (SELECT * FROM ${newRows(table)} n)`,
  feedback,
});

/** Every deposit the learner marked as done must be approved by the bank and paid in once */
export const depositsCredited = (userId: number): Expectation[] => {
  const credited = `
    FROM "OnRampTransaction" n
    JOIN ${before(`"OnRampTransaction"`)} b USING ("id")
    LEFT JOIN bank."BankPayment" p ON p."id"::text = n."token"
    WHERE n."status" = 'Success' AND b."status" <> 'Success'`;
  const total = `(SELECT coalesce(sum(n."amount"), 0) ${credited})`;
  const entries = `FROM ${newRows(`"LedgerEntry"`)} e WHERE "userId" = ${userId}`;
  return [
    {
      isMet: `NOT EXISTS (SELECT * ${credited} AND p."status" IS DISTINCT FROM 'Approved')`,
      feedback:
        "You marked a deposit as done that the bank has not approved. No money came in for it.",
    },
    {
      isMet: `${changeOf(`"Balance"`, "amount", `n."userId" = ${userId}`)} = ${total}`,
      feedback:
        "Your balance should go up by exactly the deposits you marked as done, once each.",
    },
    {
      isMet: `(SELECT coalesce(sum("amount"), 0) = ${total} AND count(*) = (SELECT count(*) ${credited}) AND coalesce(bool_and("type" = 'Deposit'), true) ${entries})`,
      feedback:
        'Your ledger needs one new "Deposit" row for each deposit you marked as done, with a positive amount.',
    },
    changedBy(
      changeOf(`"Balance"`, "locked", `n."userId" = ${userId}`),
      0,
      'The "locked" money of your balance',
    ),
    {
      isMet: `NOT EXISTS (
        SELECT * FROM ${before(`"OnRampTransaction"`)} b
        LEFT JOIN "OnRampTransaction" n USING ("id")
        WHERE n."token" IS NULL
          OR to_jsonb(n) - 'status' <> to_jsonb(b) - 'status'
          OR (n."status" <> b."status" AND n."status" <> 'Success')
      )`,
      feedback:
        "A deposit was removed or changed in a way it should not be. Only the status of the approved deposit changes, so leave the others alone.",
    },
    noNewRows(
      `"OnRampTransaction"`,
      "Do not add a deposit. Change the one that is already there.",
    ),
    endsAtBalance(userId, "your"),
    ...onlyWalletsOf([userId]),
  ];
};
