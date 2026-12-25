import { refundRequest } from "./answers";
import {
  entryAdded,
  merchantChanged,
  noNewRows,
  onlyWalletsOf,
  untouched,
  walletChanged,
} from "./expectations";
import {
  addRequests,
  ASHA,
  earn,
  holdWithdrawal,
  idOf,
  merchantIdOf,
  openShop,
  openWallet,
  post,
  ROHAN,
} from "./scenario";
import { NOW, sql } from "./sql";
import type { Mission } from "./types";

const RIVAL = "rival@example.test";
const FIRST_PAYMENT = "e0000000-0000-4000-8000-000000000001";
const SECOND_PAYMENT = "60000000-0000-4000-8000-000000000002";
const REJECTED_PAYOUT = "f0000000-0000-4000-8000-000000000001";
const WAITING_PAYOUT = "90000000-0000-4000-8000-000000000002";

const daysAgo = (days: number, hour: number) =>
  `date_trunc('day', ${NOW}) - interval '${days} days' + interval '${hour} hours'`;

export const merchantMissions: Mission[] = [
  {
    id: "success-rate",
    app: "merchant",
    level: "Report",
    title: "How many requests get paid?",
    story:
      'For each "status" of your payment requests, return the status, how many there are, their total amount in paise, and their share of all your requests as a percentage with one decimal (like 57.1).',
    concept:
      "This shows how many requests turn into money. Payment companies also watch the success rate, which counts only payments someone tried to make. A sudden drop in either often means that something broke, such as a bank being down.",
    tables: ["PaymentRequest"],
    hints: [
      'Start with GROUP BY "status" for your own "merchantId".',
      "sum(count(*)) OVER () is the number of requests in all groups together.",
      "Multiply by 100.0 rather than 100, so the division keeps its decimals, and use round(..., 1).",
    ],
    setup: (merchantId) => sql`
      ${openWallet(ASHA, 500000)}
      ${openShop("Book Barn", RIVAL)}
      ${addRequests([
        {
          merchantId,
          amount: 45000,
          description: "Order 1001",
          payerId: idOf(ASHA),
        },
        {
          merchantId,
          amount: 27500,
          description: "Order 1002",
          payerId: idOf(ASHA),
        },
        {
          merchantId,
          amount: 99900,
          description: "Order 1003",
          payerId: idOf(ASHA),
        },
        {
          merchantId,
          amount: 12000,
          description: "Order 1004",
          status: "Open",
        },
        {
          merchantId,
          amount: 64000,
          description: "Order 1005",
          status: "Open",
        },
        {
          merchantId,
          amount: 30000,
          description: "Order 1006",
          status: "Cancelled",
        },
        {
          merchantId: merchantIdOf(RIVAL),
          amount: 52000,
          description: "Novel",
          payerId: idOf(ASHA),
        },
        {
          merchantId: merchantIdOf(RIVAL),
          amount: 18000,
          description: "Atlas",
          status: "Cancelled",
        },
      ])}
      ${earn(merchantId, 172400)}
    `,
    solution: (merchantId) => sql`
      SELECT
        "status",
        count(*) AS "requests",
        sum("amount") AS "total",
        round(100.0 * count(*) / sum(count(*)) OVER (), 1) AS "share"
      FROM "PaymentRequest"
      WHERE "merchantId" = ${merchantId}
      GROUP BY "status";
    `,
    check: { kind: "answer" },
  },
  {
    id: "daily-settlement",
    app: "merchant",
    level: "Report",
    title: "Daily settlement report",
    story:
      'For each day on which one of your paid requests was created, return the day (in UTC), the number of paid requests, and their total in paise. Put the newest day first, and count only requests that are "Paid".',
    concept:
      "Payment companies group a merchant's payments, often by day, and send the money to the merchant's bank one or more working days later, after taking out fees and refunds. This is called settlement. A daily report like this is what merchants compare with the money that arrives.",
    tables: ["PaymentRequest"],
    hints: [
      '"createdAt" holds a time too, so first cut it down to the day.',
      "date_trunc('day', \"createdAt\") gives the start of the day.",
      "Group by the day, filter on merchant and status in the WHERE, and sort by the day with DESC.",
    ],
    setup: (merchantId) => sql`
      ${openWallet(ASHA, 500000)}
      ${openShop("Book Barn", RIVAL)}
      ${addRequests([
        {
          merchantId,
          amount: 45000,
          description: "Order 1011",
          payerId: idOf(ASHA),
          createdAt: daysAgo(4, 10),
        },
        {
          merchantId,
          amount: 27500,
          description: "Order 1012",
          payerId: idOf(ASHA),
          createdAt: daysAgo(2, 9),
        },
        {
          merchantId,
          amount: 99900,
          description: "Order 1013",
          payerId: idOf(ASHA),
          createdAt: daysAgo(2, 18),
        },
        {
          merchantId,
          amount: 12000,
          description: "Order 1014",
          status: "Open",
          createdAt: daysAgo(2, 19),
        },
        {
          merchantId,
          amount: 64000,
          description: "Order 1015",
          payerId: idOf(ASHA),
          createdAt: daysAgo(1, 12),
        },
        {
          merchantId,
          amount: 30000,
          description: "Order 1016",
          status: "Cancelled",
          createdAt: daysAgo(1, 13),
        },
        {
          merchantId: merchantIdOf(RIVAL),
          amount: 52000,
          description: "Novel",
          payerId: idOf(ASHA),
          createdAt: daysAgo(1, 14),
        },
      ])}
      ${earn(merchantId, 236400)}
    `,
    solution: (merchantId) => sql`
      SELECT
        date_trunc('day', "createdAt") AS "day",
        count(*) AS "payments",
        sum("amount") AS "total"
      FROM "PaymentRequest"
      WHERE "merchantId" = ${merchantId}
        AND "status" = 'Paid'
      GROUP BY "day"
      ORDER BY "day" DESC;
    `,
    check: { kind: "answer", orderBy: "day" },
  },
  {
    id: "reverse-payment",
    app: "merchant",
    level: "Fix an incident",
    title: "Reverse a payment made twice",
    story:
      'Asha Rao (phone number 90001) paid your "Order 1042" twice. Give one payment back: set one of the two requests to "Cancelled", take the money from your "balance", add it to Asha\'s wallet, and add a "MerchantPayment" row with a positive amount to her ledger. Other orders have the same price, so be careful.',
    concept:
      "The company, not the customer, should find double payments. The usual sign is the same customer, order and amount within a short time. The amount alone is not enough, because many orders cost the same.",
    tables: ["PaymentRequest", "Merchant", "User", "Balance", "LedgerEntry"],
    hints: [
      'GROUP BY "payerId", "description", "amount" with HAVING count(*) > 1 shows what was paid twice.',
      "Choose one of the two by its id, and make all four changes in one transaction.",
      'Asha\'s new ledger row has the refund as a positive amount, and "balanceAfter" is her new "amount" plus "locked".',
    ],
    setup: (merchantId) => sql`
      ${openWallet(ASHA, 500000)}
      ${openWallet(ROHAN, 300000)}
      ${addRequests([
        {
          merchantId,
          amount: 60000,
          description: "Order 1041",
          payerId: idOf(ASHA),
          createdAt: `${NOW} - interval '1 hour'`,
        },
        {
          id: FIRST_PAYMENT,
          merchantId,
          amount: 60000,
          description: "Order 1042",
          payerId: idOf(ASHA),
          createdAt: `${NOW} - interval '20 seconds'`,
        },
        {
          id: SECOND_PAYMENT,
          merchantId,
          amount: 60000,
          description: "Order 1042",
          payerId: idOf(ASHA),
        },
        {
          merchantId,
          amount: 60000,
          description: "Order 1043",
          payerId: idOf(ROHAN),
        },
      ])}
      ${post(idOf(ASHA), "MerchantPayment", -60000, "Order 1041")}
      ${post(idOf(ASHA), "MerchantPayment", -60000, "Order 1042")}
      ${post(idOf(ASHA), "MerchantPayment", -60000, "Order 1042")}
      ${post(idOf(ROHAN), "MerchantPayment", -60000, "Order 1043")}
      ${earn(merchantId, 240000)}
      ${openShop("Book Barn", RIVAL)}
      ${earn(merchantIdOf(RIVAL), 90000)}
    `,
    solution: () => refundRequest(SECOND_PAYMENT, "Refund for Order 1042"),
    check: {
      kind: "change",
      expect: (merchantId) => [
        {
          isMet: `(SELECT count(*) FILTER (WHERE "status" = 'Paid') = 1 AND count(*) FILTER (WHERE "status" = 'Cancelled') = 1 FROM "PaymentRequest" WHERE "id" IN ('${FIRST_PAYMENT}', '${SECOND_PAYMENT}'))`,
          feedback:
            'Of the two requests for Order 1042, one should be "Cancelled" and the other should stay "Paid".',
        },
        untouched(
          `"PaymentRequest"`,
          "A payment request for another order changed too.",
          `"id" NOT IN ('${FIRST_PAYMENT}', '${SECOND_PAYMENT}')`,
        ),
        ...merchantChanged(merchantId, { balance: -60000 }, "your business"),
        untouched(
          `"Merchant"`,
          "Another merchant changed too. Check the WHERE of your UPDATE.",
          `"id" <> ${merchantId}`,
        ),
        ...walletChanged(idOf(ASHA), { amount: 60000 }, "Asha's"),
        ...entryAdded(
          idOf(ASHA),
          { type: "MerchantPayment", amount: 60000 },
          "Asha's",
        ),
        ...onlyWalletsOf([idOf(ASHA)]),
      ],
    },
  },
  {
    id: "failed-payout",
    app: "merchant",
    level: "Fix an incident",
    title: "Return money from a failed payout",
    story: `The bank rejected your ₹800 payout with reference ${REJECTED_PAYOUT}, because the account does not exist. Mark it "Failure", fill in a "failureReason", and move the held money from "locked" back to "balance". Another payout is still waiting, so leave that one alone.`,
    concept:
      "A payout (money sent to a bank account) can fail after it was accepted. Because the money was only held, giving it back is simple. If it stays locked, the merchant loses the use of it, which is one of the most common complaints.",
    tables: ["OffRampTransaction", "Merchant", "bank.BankPayout"],
    hints: [
      'Payouts are in "OffRampTransaction", and the bank\'s answers are in bank."BankPayout" with the same reference.',
      'One UPDATE on "Merchant" can lower "locked" and raise "balance" by the same amount.',
      'Set "status" and "failureReason" only where the reference matches and the status is still "Processing", in the same transaction.',
    ],
    setup: (merchantId) => sql`
      ${earn(merchantId, 300000)}
      ${holdWithdrawal({ owner: { merchantId }, reference: REJECTED_PAYOUT, accountNumber: "500000009999", amount: 80000 })}
      ${holdWithdrawal({ owner: { merchantId }, reference: WAITING_PAYOUT, accountNumber: "500000001234", amount: 50000 })}
      INSERT INTO bank."BankPayout" ("reference", "accountNumber", "amount", "status")
      VALUES ('${REJECTED_PAYOUT}', '500000009999', 80000, 'Rejected');
      ${openShop("Book Barn", RIVAL)}
      UPDATE "Merchant" SET "balance" = 100000, "locked" = 100000 WHERE "email" = '${RIVAL}';
    `,
    solution: () => sql`
      -- A repeat finds no "Processing" row, so it changes nothing
      WITH failed AS (
        UPDATE "OffRampTransaction"
        SET "status" = 'Failure',
            "failureReason" = 'The bank rejected this withdrawal'
        WHERE "reference" = '${REJECTED_PAYOUT}'
          AND "status" = 'Processing'
        RETURNING "merchantId", "amount"
      )
      UPDATE "Merchant"
      SET "balance" = "Merchant"."balance" + failed."amount",
          "locked" = "Merchant"."locked" - failed."amount"
      FROM failed
      WHERE "Merchant"."id" = failed."merchantId";
    `,
    check: {
      kind: "change",
      expect: (merchantId) => [
        {
          isMet: `(SELECT "status" = 'Failure' FROM "OffRampTransaction" WHERE "reference" = '${REJECTED_PAYOUT}')`,
          feedback: 'The rejected payout should be "Failure".',
        },
        {
          isMet: `(SELECT coalesce(trim("failureReason"), '') <> '' FROM "OffRampTransaction" WHERE "reference" = '${REJECTED_PAYOUT}')`,
          feedback:
            'The rejected payout needs a "failureReason", so support can explain what happened.',
        },
        untouched(
          `"OffRampTransaction"`,
          "Another payout changed too. The bank has not rejected that one.",
          `"reference" <> '${REJECTED_PAYOUT}'`,
        ),
        noNewRows(
          `"OffRampTransaction"`,
          "Do not add a payout. Change the one that failed.",
        ),
        ...merchantChanged(
          merchantId,
          { balance: 80000, locked: -80000 },
          "your business",
        ),
        untouched(
          `"Merchant"`,
          "Another merchant changed too. Check the WHERE of your UPDATE.",
          `"id" <> ${merchantId}`,
        ),
      ],
    },
  },
];
