import { before } from "./copies";
import { noNewRows, untouched } from "./expectations";
import {
  accountIdOf,
  accountOf,
  addEarlierEntries,
  addWebhook,
  ASHA,
  openAccount,
  postToAccount,
  ROHAN,
} from "./scenario";
import { sql } from "./sql";
import type { Mission } from "./types";

const MEERA = { name: "Meera Iyer", number: "90003" };
const WEBHOOKS = `bank."WebhookDelivery"`;
const WAS_DEAD = `(SELECT "id" FROM ${before(WEBHOOKS)} WHERE "status" = 'Dead')`;

const reference = (number: number) =>
  `${number}b000000-0000-4000-8000-000000000000`;

export const bankMissions: Mission[] = [
  {
    id: "statement-totals",
    app: "bank",
    level: "Report",
    title: "Totals on a statement",
    story:
      'For each entry on your account, return its "id", its "amount", the total money in so far, and the total money out so far, that entry included. Go in order of "id", keep money out negative, and show 0 rather than an empty value.',
    concept:
      "A bank statement shows a running total, so anyone can check it line by line. Money in is called a credit and money out a debit, and banks report them apart because the sum alone hides how much really moved.",
    tables: ["bank.BankAccount", "bank.BankEntry"],
    hints: [
      'Entries belong to an "accountId". Find yours in bank."BankAccount" by "customerId".',
      'sum(...) OVER (ORDER BY "id") gives a total so far.',
      'greatest("amount", 0) keeps only money in, and least("amount", 0) keeps only money out.',
    ],
    setup: (customerId) => sql`
      ${openAccount(ASHA)}
      ${postToAccount(accountOf(ASHA), 500000, "Opening deposit")}
      ${postToAccount(accountIdOf(customerId), 250000, "Salary")}
      ${postToAccount(accountIdOf(customerId), -60000, "To PaySim Wallet")}
      ${postToAccount(accountOf(ASHA), -75000, "To PaySim Wallet")}
      ${postToAccount(accountIdOf(customerId), 30000, "From PaySim Wallet")}
      ${postToAccount(accountIdOf(customerId), -120000, "To PaySim Wallet")}
    `,
    solution: (customerId) => sql`
      SELECT
        entry."id",
        entry."amount",
        sum(greatest(entry."amount", 0)) OVER (ORDER BY entry."id") AS "money in",
        sum(least(entry."amount", 0)) OVER (ORDER BY entry."id") AS "money out"
      FROM bank."BankEntry" entry
      JOIN bank."BankAccount" account ON account."id" = entry."accountId"
      WHERE account."customerId" = ${customerId}
      ORDER BY entry."id";
    `,
    check: { kind: "answer", orderBy: "id" },
  },
  {
    id: "balance-check",
    app: "bank",
    level: "Report",
    title: "Do the balances add up?",
    story:
      'Find every account whose "balance" is not the sum of its entries. Return "accountNumber", "balance" and the sum of the entries. An account without entries has a sum of 0.',
    concept:
      "A balance is only a quick copy of what the entries add up to. Banks compare the two every night, and a difference means that money moved without a record. The entries are trusted, not the balance.",
    tables: ["bank.BankAccount", "bank.BankEntry"],
    hints: [
      "An account without any entries can be wrong too, so a plain JOIN is not enough.",
      "LEFT JOIN keeps every account, and coalesce(sum(...), 0) turns an empty sum into 0.",
      "Compare a sum with HAVING, because WHERE runs before the rows are grouped.",
    ],
    setup: (customerId) => sql`
      ${addEarlierEntries(customerId)}
      ${openAccount(ASHA)}
      ${postToAccount(accountOf(ASHA), 500000, "Opening deposit")}
      ${postToAccount(accountOf(ASHA), -75000, "To PaySim Wallet")}
      ${openAccount(ROHAN)}
      ${postToAccount(accountOf(ROHAN), 500000, "Opening deposit")}
      ${postToAccount(accountOf(ROHAN), -40000, "To PaySim Wallet")}
      UPDATE bank."BankAccount" SET "balance" = "balance" + 40000 WHERE "id" = ${accountOf(ROHAN)};
      ${openAccount(MEERA)}
      UPDATE bank."BankAccount" SET "balance" = 250000 WHERE "id" = ${accountOf(MEERA)};
    `,
    solution: () => sql`
      SELECT
        account."accountNumber",
        account."balance",
        coalesce(sum(entry."amount"), 0) AS "entries"
      FROM bank."BankAccount" account
      LEFT JOIN bank."BankEntry" entry ON entry."accountId" = account."id"
      GROUP BY account."id"
      HAVING account."balance" <> coalesce(sum(entry."amount"), 0);
    `,
    check: { kind: "answer" },
  },
  {
    id: "dead-webhooks",
    app: "bank",
    level: "Fix an incident",
    title: "Send lost messages again",
    story:
      'The wallet was down for days, so the bank gave up on some webhooks (messages to the wallet) and marked them "Dead". The wallet is back. Set the dead ones to "Pending" with 0 "attempts" and a "nextAttemptAt" of now, and leave all others alone.',
    concept:
      "A sender tries again with longer and longer waits, and gives up after a number of attempts. Messages it gave up on are kept, not deleted, so they can be sent again after an outage. That is safe, because the receiver ignores repeats.",
    tables: ["bank.WebhookDelivery"],
    hints: [
      'Look at the messages first: group them by "status", and read "lastError".',
      "One UPDATE can set all three columns.",
      'Without a WHERE on "status", you would also send messages again that already arrived.',
    ],
    setup: () => sql`
      ${addWebhook({ type: "payment.captured", reference: reference(1), amount: 120000, status: "Dead", attempts: 10, dueIn: "-3 days" })}
      ${addWebhook({ type: "payout.settled", reference: reference(2), amount: 45000, status: "Dead", attempts: 10, dueIn: "-3 days" })}
      ${addWebhook({ type: "payment.failed", reference: reference(3), amount: 30000, status: "Dead", attempts: 10, dueIn: "-2 days" })}
      ${addWebhook({ type: "payment.captured", reference: reference(4), amount: 80000, status: "Delivered", attempts: 1, dueIn: "-4 hours" })}
      ${addWebhook({ type: "payment.captured", reference: reference(5), amount: 66000, status: "Pending", attempts: 6, dueIn: "10 minutes" })}
    `,
    solution: () => sql`
      UPDATE bank."WebhookDelivery"
      SET "status" = 'Pending',
          "attempts" = 0,
          "nextAttemptAt" = now()
      WHERE "status" = 'Dead';
    `,
    check: {
      kind: "change",
      expect: () => [
        {
          isMet: `(SELECT count(*) = (SELECT count(*) FROM ${WAS_DEAD} d) AND bool_and("status" = 'Pending') FROM ${WEBHOOKS} WHERE "id" IN ${WAS_DEAD})`,
          feedback: 'Every message that was "Dead" should now be "Pending".',
        },
        {
          isMet: `(SELECT bool_and("attempts" = 0) FROM ${WEBHOOKS} WHERE "id" IN ${WAS_DEAD})`,
          feedback:
            'Set "attempts" back to 0, or the bank gives up again after one more failure.',
        },
        {
          isMet: `(SELECT bool_and("nextAttemptAt" BETWEEN now() - interval '1 day' AND now() + interval '1 minute') FROM ${WEBHOOKS} WHERE "id" IN ${WAS_DEAD})`,
          feedback: 'Set "nextAttemptAt" to now, so the messages go out.',
        },
        untouched(
          WEBHOOKS,
          'A message that was not "Dead" changed too. Check the WHERE of your UPDATE.',
          `"status" <> 'Dead'`,
        ),
        noNewRows(
          WEBHOOKS,
          "Do not add new messages. Change the ones that are already there.",
        ),
      ],
    },
  },
];
