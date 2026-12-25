interface Answers {
  right?: string[];
  wrong: { sql: string; feedback: RegExp }[];
}

const ASHA = `(SELECT "id" FROM "User" WHERE "number" = '90001')`;
const LEDGER = `"LedgerEntry" ("userId", "type", "amount", "balanceAfter", "description")`;

const entry = (
  userId: number | string,
  type: string,
  amount: number,
  total = `"amount" + "locked"`,
) =>
  `INSERT INTO ${LEDGER} SELECT "userId", '${type}', ${amount}, ${total}, 'Mine' FROM "Balance" WHERE "userId" = ${userId};`;

const change = (userId: number | string, amount: number, locked = 0) =>
  `UPDATE "Balance" SET "amount" = "amount" + ${amount}, "locked" = "locked" + ${locked} WHERE "userId" = ${userId};`;

const send = (userId: number) => ({
  balances: change(userId, -25000) + change(ASHA, 25000),
  entries:
    entry(userId, "TransferOut", -25000) + entry(ASHA, "TransferIn", 25000),
  transfer: `INSERT INTO "p2pTransfer" ("amount", "timestamp", "fromUserId", "toUserId") VALUES (25000, now(), ${userId}, ${ASHA});`,
});

const depositStatus = (token: string, guard = "") =>
  `UPDATE "OnRampTransaction" SET "status" = 'Success' WHERE "token" = '${token}' ${guard};`;
const ONCE = "b0000000-0000-4000-8000-000000000001";
const settleOnce = (id: number) =>
  `DO $$ BEGIN
        UPDATE "OnRampTransaction" SET "status" = 'Success' WHERE "token" = '${ONCE}' AND "status" = 'Processing';
        IF FOUND THEN ${change(id, 150000)} ${entry(id, "Deposit", 150000)} END IF;
      END $$;`;

export const depositSteps = (userId: number) => ({
  credit: change(userId, 150000) + entry(userId, "Deposit", 150000),
  status: depositStatus(ONCE),
});
const LOST = "c0000000-0000-4000-8000-000000000002";

const paid = "a0000000-0000-4000-8000-000000000001";
const settle = `UPDATE "OffRampTransaction" SET "status" = 'Success' WHERE "reference" = '${paid}';`;

const cancel = (id: string) =>
  `UPDATE "PaymentRequest" SET "status" = 'Cancelled' WHERE "id" = '${id}';`;
const FIRST_CHARGE = "d0000000-0000-4000-8000-000000000001";
const takeFromCafe = `UPDATE "Merchant" SET "balance" = "balance" - 45000 WHERE "email" = 'cafe@example.test';`;
const FIRST_PAYMENT = "e0000000-0000-4000-8000-000000000001";
const takeFromMe = (id: number) =>
  `UPDATE "Merchant" SET "balance" = "balance" - 60000 WHERE "id" = ${id};`;

const rejected = "f0000000-0000-4000-8000-000000000001";
const fail = `UPDATE "OffRampTransaction" SET "status" = 'Failure', "failureReason" = 'No such account' WHERE "reference" = '${rejected}';`;

/** What learners may try, besides the solution */
export const answers: Record<string, (ownerId: number) => Answers> = {
  "money-out": (id) => ({
    right: [
      `SELECT "createdAt", "amount" AS paid, "description" FROM "LedgerEntry" WHERE "userId" = ${id} AND "amount" < 0 ORDER BY abs("amount") DESC, "id" DESC`,
    ],
    wrong: [
      {
        sql: `SELECT "description", "amount", "createdAt" FROM "LedgerEntry" WHERE "amount" < 0 ORDER BY "amount"`,
        feedback: /You returned \d+ rows, \d+ were expected/,
      },
      {
        sql: `SELECT "description", "amount", "createdAt" FROM "LedgerEntry" WHERE "userId" = ${id} AND "amount" < 0 ORDER BY "amount" DESC`,
        feedback: /order is not/,
      },
      {
        sql: `SELECT * FROM "LedgerEntry" WHERE "userId" = ${id} AND "amount" < 0 ORDER BY "amount"`,
        feedback: /You returned 7 columns, 3 were expected/,
      },
    ],
  }),
  "totals-by-type": (id) => ({
    right: [
      `SELECT sum("amount")::numeric(12, 2), "type"::text, count("id")::int FROM "LedgerEntry" WHERE "userId" = ${id} GROUP BY 2 ORDER BY 1`,
    ],
    wrong: [
      {
        sql: `SELECT "type", count(*), avg("amount") FROM "LedgerEntry" WHERE "userId" = ${id} GROUP BY "type"`,
        feedback: /right values for "total"/,
      },
      {
        sql: `SELECT "type", count(*), sum("amount") FROM "LedgerEntry" GROUP BY "type"`,
        feedback: /rows, \d were expected|right values/,
      },
    ],
  }),
  "monthly-limit": () => ({
    right: [
      `SELECT "id", "amount", (SELECT sum(p."amount") FROM "LedgerEntry" p WHERE p."userId" = e."userId" AND p."amount" < 0 AND p."id" <= e."id" AND to_char(p."createdAt", 'YYYY-MM') = to_char(e."createdAt", 'YYYY-MM')) FROM "LedgerEntry" e WHERE "userId" = ${ASHA} AND "amount" < 0 ORDER BY "id"`,
    ],
    wrong: [
      {
        sql: `SELECT "id", "amount", sum("amount") OVER (PARTITION BY date_trunc('month', "createdAt") ORDER BY "id") FROM "LedgerEntry" WHERE "userId" = ${ASHA} AND "amount" < 0 ORDER BY "id" DESC`,
        feedback: /order is not/,
      },
      {
        sql: `SELECT "id", "amount", sum("amount") OVER (ORDER BY "id") FROM "LedgerEntry" WHERE "userId" = ${ASHA} AND "amount" < 0`,
        feedback: /"total so far"/,
      },
    ],
  }),
  "broken-entry": (id) => ({
    right: [
      `SELECT * FROM (SELECT "id", "amount", "balanceAfter", "amount" + lag("balanceAfter") OVER (PARTITION BY "userId" ORDER BY "id") AS e FROM "LedgerEntry") s WHERE e <> "balanceAfter"`,
    ],
    wrong: [
      {
        sql: `SELECT * FROM (SELECT "id", "amount", "balanceAfter", "amount" + lag("balanceAfter") OVER (ORDER BY "id") AS e FROM "LedgerEntry") s WHERE e <> "balanceAfter"`,
        feedback: /rows, 1 was expected/,
      },
      {
        sql: `SELECT "id", "amount", "balanceAfter", 0 FROM "LedgerEntry" WHERE "userId" = ${id} AND "amount" = 50000`,
        feedback: /"expected"/,
      },
    ],
  }),
  "send-money": (id) => {
    const { balances, entries, transfer } = send(id);
    return {
      right: [
        // One statement after the other, and the receiver first
        transfer +
          change(ASHA, 25000) +
          entry(ASHA, "TransferIn", 25000) +
          change(id, -25000) +
          entry(id, "TransferOut", -25000),
      ],
      wrong: [
        { sql: balances + transfer, feedback: /exactly one new "TransferOut"/ },
        { sql: balances + entries, feedback: /"p2pTransfer" needs/ },
        {
          sql: balances + balances + entries + transfer,
          feedback: /"amount" of your balance should go down by 25000/,
        },
        {
          sql: `${balances}${entry(id, "TransferOut", 25000)}${entry(ASHA, "TransferIn", 25000)}${transfer}`,
          feedback: /negative amount/,
        },
        {
          sql: `UPDATE "Balance" SET "amount" = "amount" - 25000; ${change(ASHA, 50000)}${entries}${transfer}`,
          feedback: /Another person's balance/,
        },
        {
          sql: entries + balances + transfer,
          feedback: /"balanceAfter" in the new row of your ledger/,
        },
      ],
    };
  },
  "hold-withdrawal": (id) => {
    const note = `INSERT INTO "OffRampTransaction" ("reference", "accountNumber", "amount", "userId") VALUES ('mine-1', '500000001234', 30000, ${id});`;
    return {
      right: [note + change(id, -30000, 30000)],
      wrong: [
        { sql: change(id, -30000) + note, feedback: /"locked" money of your/ },
        { sql: change(id, -30000, 30000), feedback: /"OffRampTransaction"/ },
        {
          sql:
            change(id, -30000, 30000) + note + entry(id, "Withdrawal", -30000),
          feedback: /only held/,
        },
        {
          sql: `UPDATE "Balance" SET "amount" = "amount" - 30000, "locked" = "locked" + 30000; ${note}`,
          feedback: /Another person's balance/,
        },
      ],
    };
  },
  "settle-withdrawal": (id) => {
    const written = entry(id, "Withdrawal", -30000);
    return {
      right: [change(id, 0, -30000) + written + settle],
      wrong: [
        { sql: settle + change(id, 0, -30000), feedback: /"Withdrawal" row/ },
        {
          sql: settle + change(id, -30000, -30000) + written,
          feedback: /"amount" of your balance should stay the same/,
        },
        {
          sql: `UPDATE "OffRampTransaction" SET "status" = 'Success'; ${change(id, 0, -30000)}${written}`,
          feedback: /Another withdrawal changed/,
        },
      ],
    };
  },
  "deposit-once": (id) => ({
    right: [settleOnce(id)],
    wrong: [
      {
        sql:
          settleOnce(id) +
          `UPDATE "OnRampTransaction" SET "status" = 'Failure' WHERE "token" = '40000000-0000-4000-8000-000000000002'`,
        feedback: /leave the others alone/,
      },
      {
        sql:
          settleOnce(id) +
          `DELETE FROM "OnRampTransaction" WHERE "token" = '40000000-0000-4000-8000-000000000002'`,
        feedback: /leave the others alone/,
      },
      {
        sql:
          settleOnce(id) +
          `INSERT INTO "OnRampTransaction" ("userId", "token", "provider", "amount", "status", "startTime") VALUES (${id}, 'mine', 'Me', 1, 'Processing', now()) ON CONFLICT DO NOTHING`,
        feedback: /Do not add a deposit/,
      },
      {
        sql:
          depositStatus(ONCE, `AND "status" = 'Processing'`) +
          change(id, 150000) +
          entry(id, "Deposit", 150000),
        feedback: /ran your SQL a second time/,
      },
      {
        sql:
          depositStatus(ONCE) +
          change(id, 300000) +
          entry(id, "Deposit", 150000),
        feedback: /once each/,
      },
      {
        sql: depositStatus(ONCE) + change(id, 150000),
        feedback: /one new "Deposit" row/,
      },
      {
        sql: `UPDATE "OnRampTransaction" SET "status" = 'Success' WHERE "status" = 'Processing'; ${change(id, 150000)}${entry(id, "Deposit", 150000)}`,
        feedback: /bank has not approved/,
      },
    ],
  }),
  "refund-double-charge": (id) => {
    const written = entry(id, "MerchantPayment", 45000);
    return {
      right: [
        cancel(FIRST_CHARGE) + takeFromCafe + change(id, 45000) + written,
      ],
      wrong: [
        {
          sql: cancel(FIRST_CHARGE) + change(id, 45000) + written,
          feedback: /"balance" of Corner Cafe should go down by 45000/,
        },
        {
          sql: `${cancel(FIRST_CHARGE)}${takeFromCafe}${change(id, 45000)} DELETE FROM "LedgerEntry" WHERE "id" = (SELECT max("id") FROM "LedgerEntry" WHERE "userId" = ${id});`,
          feedback: /old ledger row was changed or removed/,
        },
        {
          sql: `UPDATE "PaymentRequest" SET "status" = 'Cancelled' WHERE "description" = 'Order 207'; ${takeFromCafe}${change(id, 45000)}${written}`,
          feedback: /Of the two requests/,
        },
      ],
    };
  },
  "reconcile-deposits": (id) => ({
    right: [
      change(id, 120000) + entry(id, "Deposit", 120000) + depositStatus(LOST),
    ],
    wrong: [
      {
        sql:
          depositStatus(LOST, `AND "status" = 'Processing'`) +
          change(id, 120000) +
          entry(id, "Deposit", 120000) +
          `UPDATE "OnRampTransaction" SET "status" = 'Failure' WHERE "token" = '20000000-0000-4000-8000-000000000003'`,
        feedback: /leave the others alone/,
      },
      {
        sql:
          depositStatus(LOST, `AND "status" = 'Processing'`) +
          change(id, 120000) +
          entry(id, "Deposit", 120000) +
          `DELETE FROM "OnRampTransaction" WHERE "token" = '20000000-0000-4000-8000-000000000003'`,
        feedback: /leave the others alone/,
      },
      {
        sql:
          depositStatus(LOST, `AND "status" = 'Processing'`) +
          change(id, 120000) +
          entry(id, "Deposit", 120000) +
          `INSERT INTO "OnRampTransaction" ("userId", "token", "provider", "amount", "status", "startTime") VALUES (${id}, 'mine', 'Me', 1, 'Processing', now()) ON CONFLICT DO NOTHING`,
        feedback: /Do not add a deposit/,
      },
      { sql: depositStatus(LOST), feedback: /balance should go up/ },
      {
        sql: `UPDATE "OnRampTransaction" SET "status" = 'Success' WHERE "status" = 'Processing'; ${change(id, 240000)}${entry(id, "Deposit", 240000)}`,
        feedback: /bank has not approved/,
      },
      {
        sql: change(id, 120000) + entry(id, "Deposit", 120000),
        feedback: /still not "Success"/,
      },
    ],
  }),
  "success-rate": (id) => ({
    right: [
      `SELECT "status", count(*), sum("amount"), round(count(*) * 100::numeric / (SELECT count(*) FROM "PaymentRequest" WHERE "merchantId" = ${id}), 1) FROM "PaymentRequest" WHERE "merchantId" = ${id} GROUP BY 1`,
    ],
    wrong: [
      {
        sql: `SELECT "status", count(*), sum("amount"), 100 * count(*) / sum(count(*)) OVER () FROM "PaymentRequest" GROUP BY 1`,
        feedback: /rows, \d were expected|right values/,
      },
      {
        sql: `SELECT "status", count(*), sum("amount"), count(*) / sum(count(*)) OVER () FROM "PaymentRequest" WHERE "merchantId" = ${id} GROUP BY 1`,
        feedback: /"share"/,
      },
    ],
  }),
  "daily-settlement": (id) => ({
    right: [
      `SELECT "createdAt"::date, count(*), sum("amount") FROM "PaymentRequest" WHERE "merchantId" = ${id} AND "status" = 'Paid' GROUP BY 1 ORDER BY 1 DESC`,
      `SELECT to_char("createdAt", 'YYYY-MM-DD'), count(*), sum("amount") FROM "PaymentRequest" WHERE "merchantId" = ${id} AND "status" = 'Paid' GROUP BY 1 ORDER BY 1 DESC`,
    ],
    wrong: [
      {
        sql: `SELECT "createdAt"::date, count(*), sum("amount") FROM "PaymentRequest" WHERE "merchantId" = ${id} AND "status" = 'Paid' GROUP BY 1 ORDER BY 1`,
        feedback: /order is not/,
      },
      {
        sql: `SELECT "createdAt"::date, count(*), sum("amount") FROM "PaymentRequest" WHERE "merchantId" = ${id} GROUP BY 1 ORDER BY 1 DESC`,
        feedback: /rows|right values/,
      },
    ],
  }),
  "reverse-payment": (id) => {
    const written = entry(ASHA, "MerchantPayment", 60000);
    return {
      right: [
        cancel(FIRST_PAYMENT) + takeFromMe(id) + change(ASHA, 60000) + written,
      ],
      wrong: [
        {
          sql: cancel(FIRST_PAYMENT) + takeFromMe(id) + change(ASHA, 60000),
          feedback: /Asha's ledger needs exactly one new/,
        },
        {
          sql: `UPDATE "PaymentRequest" SET "status" = 'Cancelled' WHERE "amount" = 60000; ${takeFromMe(id)}${change(ASHA, 60000)}${written}`,
          feedback: /another order changed/,
        },
        {
          sql: `${cancel(FIRST_PAYMENT)} UPDATE "Merchant" SET "balance" = "balance" - 60000; ${change(ASHA, 60000)}${written}`,
          feedback: /Another merchant changed/,
        },
      ],
    };
  },
  "failed-payout": (id) => {
    const giveBack = `UPDATE "Merchant" SET "balance" = "balance" + 80000, "locked" = "locked" - 80000 WHERE "id" = ${id};`;
    return {
      right: [giveBack + fail],
      wrong: [
        { sql: fail, feedback: /"balance" of your business should go up/ },
        {
          sql: `UPDATE "OffRampTransaction" SET "status" = 'Failure', "failureReason" = 'x'; ${giveBack}`,
          feedback: /Another payout changed/,
        },
        {
          sql: `${fail} UPDATE "Merchant" SET "balance" = "balance" + 80000 WHERE "id" = ${id};`,
          feedback: /"locked" money of your business/,
        },
        {
          sql: `${fail} UPDATE "Merchant" SET "balance" = "balance" + 80000, "locked" = "locked" - 80000;`,
          feedback: /Another merchant changed/,
        },
      ],
    };
  },
  "statement-totals": (id) => {
    const mine = `WHERE "accountId" = (SELECT "id" FROM bank."BankAccount" WHERE "customerId" = ${id})`;
    return {
      right: [
        `SELECT "id", "amount", sum(CASE WHEN "amount" > 0 THEN "amount" ELSE 0 END) OVER w, coalesce(sum("amount") FILTER (WHERE "amount" < 0) OVER w, 0) FROM bank."BankEntry" ${mine} WINDOW w AS (ORDER BY "id") ORDER BY "id"`,
      ],
      wrong: [
        {
          sql: `SELECT "id", "amount", sum(greatest("amount", 0)) OVER (ORDER BY "id"), sum(least("amount", 0)) OVER (ORDER BY "id") FROM bank."BankEntry" ${mine} ORDER BY "id" DESC`,
          feedback: /order is not/,
        },
        {
          sql: `SELECT "id", "amount", sum("amount") OVER (ORDER BY "id"), 0 FROM bank."BankEntry" ${mine}`,
          feedback: /"money in"/,
        },
        {
          sql: `SELECT "id", "amount", sum(greatest("amount", 0)) OVER (ORDER BY "id"), sum(least("amount", 0)) OVER (ORDER BY "id") FROM bank."BankEntry"`,
          feedback: /rows were expected|were expected/,
        },
      ],
    };
  },
  "balance-check": () => ({
    right: [
      `SELECT * FROM (SELECT "accountNumber", "balance", (SELECT coalesce(sum(e."amount"), 0) FROM bank."BankEntry" e WHERE e."accountId" = a."id") AS total FROM bank."BankAccount" a) t WHERE "balance" <> total`,
    ],
    wrong: [
      {
        sql: `SELECT a."accountNumber", a."balance", sum(e."amount") FROM bank."BankAccount" a JOIN bank."BankEntry" e ON e."accountId" = a."id" GROUP BY a."id" HAVING a."balance" <> sum(e."amount")`,
        feedback: /You returned \d rows?, \d were expected/,
      },
    ],
  }),
  "dead-webhooks": () => ({
    right: [
      `UPDATE bank."WebhookDelivery" SET "status" = 'Pending', "attempts" = 0, "nextAttemptAt" = CURRENT_TIMESTAMP WHERE "id" IN (SELECT "id" FROM bank."WebhookDelivery" WHERE "status" = 'Dead')`,
    ],
    wrong: [
      {
        sql: `UPDATE bank."WebhookDelivery" SET "status" = 'Pending', "attempts" = 0, "nextAttemptAt" = now()`,
        feedback: /not "Dead" changed too/,
      },
      {
        sql: `UPDATE bank."WebhookDelivery" SET "status" = 'Pending' WHERE "status" = 'Dead'`,
        feedback: /"attempts" back to 0[\s\S]*"nextAttemptAt" to now/,
      },
      {
        sql: `DELETE FROM bank."WebhookDelivery" WHERE "status" = 'Dead'`,
        feedback: /should now be "Pending"/,
      },
    ],
  }),
};
