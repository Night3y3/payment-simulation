import { refundRequest, settleDeposit } from "./answers";
import {
  depositsCredited,
  entryAdded,
  merchantChanged,
  noNewRows,
  oneNewRow,
  onlyWalletsOf,
  untouched,
  walletChanged,
} from "./expectations";
import {
  addDeposit,
  addRequests,
  addWebhook,
  ASHA,
  earn,
  holdWithdrawal,
  idOf,
  merchantIdOf,
  openShop,
  openWallet,
  post,
  ROHAN,
  topUp,
} from "./scenario";
import { NOW, sql } from "./sql";
import type { Mission } from "./types";

const CAFE = "cafe@example.test";
const SETTLED_WITHDRAWAL = "a0000000-0000-4000-8000-000000000001";
const OPEN_WITHDRAWAL = "50000000-0000-4000-8000-000000000002";
const REPEATED_DEPOSIT = "b0000000-0000-4000-8000-000000000001";
const OTHER_DEPOSIT = "40000000-0000-4000-8000-000000000002";
const CREDITED_DEPOSIT = "70000000-0000-4000-8000-000000000001";
const LOST_DEPOSIT = "c0000000-0000-4000-8000-000000000002";
const UNPAID_DEPOSIT = "20000000-0000-4000-8000-000000000003";
const FIRST_CHARGE = "d0000000-0000-4000-8000-000000000001";
const SECOND_CHARGE = "80000000-0000-4000-8000-000000000002";
const EARLIER_CHARGE = "30000000-0000-4000-8000-000000000003";

const inMonth = (monthsAgo: number, day: number) =>
  `date_trunc('month', ${NOW}) - interval '${monthsAgo} months' + interval '${day} days'`;

export const walletMissions: Mission[] = [
  {
    id: "money-out",
    app: "wallet",
    level: "Read",
    title: "Where did the money go?",
    story:
      'List every time money left your wallet. Return "description", "amount" and "createdAt", with the biggest payment first. Leave out other people\'s entries.',
    concept:
      "A ledger is the list of every change to a balance. Payment companies answer most support questions from it. Money out is stored as a negative number, so one column tells both the size and the direction.",
    tables: ["LedgerEntry"],
    hints: [
      "Money that left has an amount below zero.",
      'Filter on both "userId" and "amount" in the WHERE.',
      "The biggest payment is the most negative number, so think about which way to sort.",
    ],
    setup: (userId) => sql`
      ${openWallet(ASHA, 100000)}
      ${topUp(userId, 500000)}
      ${post(userId, "MerchantPayment", -24900, "Phone recharge")}
      ${post(userId, "TransferOut", -150000, "To Asha Rao")}
      ${post(idOf(ASHA), "TransferIn", 150000, "From a friend")}
      ${post(idOf(ASHA), "MerchantPayment", -81000, "Electricity bill")}
      ${post(userId, "MerchantPayment", -36000, "Groceries")}
    `,
    solution: (userId) => sql`
      SELECT "description", "amount", "createdAt"
      FROM "LedgerEntry"
      WHERE "userId" = ${userId}
        AND "amount" < 0
      ORDER BY "amount";
    `,
    check: { kind: "answer", orderBy: "amount" },
  },
  {
    id: "totals-by-type",
    app: "wallet",
    level: "Report",
    title: "Sum up the wallet",
    story:
      'For each "type" of entry in your ledger, return the type, how many entries there are, and the total amount in paise.',
    concept:
      "Amounts are whole numbers of paise (100 paise make 1 rupee), because floating-point numbers can lose tiny amounts when you add them up. Postgres also has an exact type, numeric. Finance teams compare totals like these with other systems every day.",
    tables: ["LedgerEntry"],
    hints: [
      "You need one row per type, so group the entries.",
      "count(*) counts the rows of a group and sum(...) adds them up.",
      'Use GROUP BY "type", and keep only your own "userId".',
    ],
    setup: (userId) => sql`
      ${openWallet(ASHA, 100000)}
      ${topUp(userId, 300000)}
      ${post(userId, "MerchantPayment", -24900, "Phone recharge")}
      ${post(userId, "MerchantPayment", -36000, "Groceries")}
      ${post(userId, "TransferOut", -50000, "To Asha Rao")}
      ${post(idOf(ASHA), "TransferIn", 50000, "From a friend")}
    `,
    solution: (userId) => sql`
      SELECT "type", count(*) AS "entries", sum("amount") AS "total"
      FROM "LedgerEntry"
      WHERE "userId" = ${userId}
      GROUP BY "type";
    `,
    check: { kind: "answer" },
  },
  {
    id: "monthly-limit",
    app: "wallet",
    level: "Report",
    title: "Watch the monthly limit",
    story:
      'Asha Rao (phone number 90001) asks how fast she used up her monthly limit. For each time money left her wallet, return "id", "amount" and the total that had left in that calendar month so far, that entry included. Go in order of "id" and keep the amounts negative.',
    concept:
      "Wallets often have a monthly limit on money going out, to slow down fraud. The app has to know the total so far at every payment, and that total starts again each month.",
    tables: ["User", "LedgerEntry"],
    hints: [
      "A window function adds a total to each row without grouping the rows together.",
      'sum("amount") OVER (ORDER BY "id") gives a total so far.',
      "PARTITION BY date_trunc('month', \"createdAt\") makes the total start again each month.",
    ],
    setup: () => sql`
      ${openWallet(ASHA, 900000, inMonth(2, 1))}
      ${post(idOf(ASHA), "MerchantPayment", -45000, "Groceries", inMonth(2, 4))}
      ${post(idOf(ASHA), "TransferOut", -120000, "To Rohan Mehta", inMonth(2, 11))}
      ${post(idOf(ASHA), "Deposit", 200000, "From Passbook Bank", inMonth(2, 15))}
      ${post(idOf(ASHA), "MerchantPayment", -30000, "Phone recharge", inMonth(2, 20))}
      ${post(idOf(ASHA), "MerchantPayment", -52000, "Groceries", inMonth(1, 3))}
      ${post(idOf(ASHA), "TransferIn", 75000, "From Rohan Mehta", inMonth(1, 9))}
      ${post(idOf(ASHA), "TransferOut", -98000, "To Rohan Mehta", inMonth(1, 17))}
    `,
    solution: () => sql`
      SELECT
        "id",
        "amount",
        sum("amount") OVER (
          PARTITION BY date_trunc('month', "createdAt")
          ORDER BY "id"
        ) AS "total so far"
      FROM "LedgerEntry"
      WHERE "userId" = (SELECT "id" FROM "User" WHERE "number" = '90001')
        AND "amount" < 0
      ORDER BY "id";
    `,
    check: { kind: "answer", orderBy: "id" },
  },
  {
    id: "broken-entry",
    app: "wallet",
    level: "Report",
    title: "Find the entry that does not add up",
    story:
      'A bug wrote a wrong balance into your ledger. Each "balanceAfter" should be the one before it plus this entry\'s "amount". Find the entry that breaks this, and return its "id", "amount", "balanceAfter" and what "balanceAfter" should have been.',
    concept:
      "Storing the balance after each entry makes a ledger a chain: any wrong link shows. Payment companies run this check all the time, so they find a bug before a customer does.",
    tables: ["LedgerEntry"],
    hints: [
      "You need each entry next to the one before it.",
      'lag("balanceAfter") OVER (ORDER BY "id") reads the value from the row before.',
      "You cannot use a window function in WHERE, so put it in a WITH query and filter outside. Ids of one person can have gaps.",
    ],
    setup: (userId) => sql`
      ${openWallet(ASHA, 100000)}
      ${topUp(userId, 200000)}
      ${post(idOf(ASHA), "MerchantPayment", -12000, "Groceries")}
      ${post(userId, "MerchantPayment", -36000, "Groceries")}
      ${post(idOf(ASHA), "MerchantPayment", -5000, "Bus ticket")}
      WITH changed AS (
        UPDATE "Balance" SET "amount" = "amount" + 500000
        WHERE "userId" = ${userId}
        RETURNING *
      )
      INSERT INTO "LedgerEntry" ("userId", "type", "amount", "balanceAfter", "description")
      SELECT "userId", 'Deposit', 50000, "amount" + "locked", 'From Passbook Bank' FROM changed;
      ${post(idOf(ASHA), "Deposit", 40000, "From Passbook Bank")}
      ${post(userId, "MerchantPayment", -24900, "Phone recharge")}
    `,
    solution: (userId) => sql`
      WITH steps AS (
        SELECT
          "id",
          "amount",
          "balanceAfter",
          lag("balanceAfter") OVER (ORDER BY "id") + "amount" AS "expected"
        FROM "LedgerEntry"
        WHERE "userId" = ${userId}
      )
      SELECT "id", "amount", "balanceAfter", "expected"
      FROM steps
      WHERE "balanceAfter" <> "expected";
    `,
    check: { kind: "answer" },
  },
  {
    id: "send-money",
    app: "wallet",
    level: "Move money",
    title: "Send money to a friend",
    story:
      'Send ₹250 (25000 paise) from your wallet to Asha Rao, phone number 90001. Change both balances, add a "TransferOut" and a "TransferIn" row to the ledger, and add a row to "p2pTransfer".',
    concept:
      "A transfer is one change made of many small ones. A transaction makes all of them happen or none, so money can never leave one wallet without reaching the other. The two ledger rows always add up to zero, which is called double entry.",
    tables: ["User", "Balance", "LedgerEntry", "p2pTransfer"],
    hints: [
      "Put everything between BEGIN and COMMIT.",
      'Update both balances first. Then "balanceAfter" is the new "amount" plus "locked", which you can read with INSERT ... SELECT from "Balance".',
      "The sender's ledger row has -25000 and the receiver's has 25000. The transfer itself has 25000 and needs a \"timestamp\".",
    ],
    setup: (userId) => sql`
      ${openWallet(ROHAN, 80000)}
      ${openWallet(ASHA, 50000)}
      ${topUp(userId, 100000)}
    `,
    solution: (userId) => sql`
      BEGIN;

      -- The table refuses a balance below zero, and that stops the whole transaction
      UPDATE "Balance"
      SET "amount" = "amount" - 25000
      WHERE "userId" = ${userId};

      UPDATE "Balance"
      SET "amount" = "amount" + 25000
      WHERE "userId" = (SELECT "id" FROM "User" WHERE "number" = '90001');

      INSERT INTO "LedgerEntry" ("userId", "type", "amount", "balanceAfter", "description")
      SELECT "userId", 'TransferOut', -25000, "amount" + "locked", 'To Asha Rao'
      FROM "Balance"
      WHERE "userId" = ${userId};

      INSERT INTO "LedgerEntry" ("userId", "type", "amount", "balanceAfter", "description")
      SELECT "userId", 'TransferIn', 25000, "amount" + "locked", 'From a friend'
      FROM "Balance"
      WHERE "userId" = (SELECT "id" FROM "User" WHERE "number" = '90001');

      INSERT INTO "p2pTransfer" ("amount", "timestamp", "fromUserId", "toUserId")
      SELECT 25000, now(), ${userId}, "id"
      FROM "User"
      WHERE "number" = '90001';

      COMMIT;
    `,
    check: {
      kind: "change",
      expect: (userId) => [
        ...walletChanged(userId, { amount: -25000 }, "your"),
        ...walletChanged(idOf(ASHA), { amount: 25000 }, "Asha's"),
        ...entryAdded(userId, { type: "TransferOut", amount: -25000 }, "your"),
        ...entryAdded(
          idOf(ASHA),
          { type: "TransferIn", amount: 25000 },
          "Asha's",
        ),
        oneNewRow(
          `"p2pTransfer"`,
          `"fromUserId" = ${userId} AND "toUserId" = ${idOf(ASHA)} AND "amount" = 25000`,
          '"p2pTransfer" needs exactly one new row, from you to Asha, with a positive amount.',
        ),
        ...onlyWalletsOf([userId, idOf(ASHA)]),
      ],
    },
  },
  {
    id: "hold-withdrawal",
    app: "wallet",
    level: "Move money",
    title: "Hold money for a withdrawal",
    story:
      'You ask to withdraw ₹300 (30000 paise) to bank account 500000001234. Move that money from "amount" to "locked", and add a "Processing" row to "OffRampTransaction" with a new unique "reference". Do not touch the ledger yet.',
    concept:
      "A bank can take a while to answer. Until then the money is held: still yours, but you cannot spend it twice. The ledger only gets a row when the money has really left.",
    tables: ["Balance", "OffRampTransaction"],
    hints: [
      "One UPDATE can change two columns: one goes down and the other goes up.",
      "Do the UPDATE and the INSERT in one transaction. The table refuses a balance below zero, and that undoes both.",
      'gen_random_uuid() makes a unique "reference". Fill in "userId" and leave "merchantId" empty.',
    ],
    setup: (userId) => sql`
      ${openWallet(ASHA, 50000)}
      ${topUp(userId, 100000)}
    `,
    solution: (userId) => sql`
      BEGIN;

      -- The table refuses a balance below zero, and that stops the whole transaction
      UPDATE "Balance"
      SET "amount" = "amount" - 30000,
          "locked" = "locked" + 30000
      WHERE "userId" = ${userId};

      INSERT INTO "OffRampTransaction" ("reference", "accountNumber", "amount", "status", "userId")
      VALUES (gen_random_uuid(), '500000001234', 30000, 'Processing', ${userId});

      COMMIT;
    `,
    check: {
      kind: "change",
      expect: (userId) => [
        ...walletChanged(userId, { amount: -30000, locked: 30000 }, "your"),
        oneNewRow(
          `"OffRampTransaction"`,
          `"userId" = ${userId} AND "amount" = 30000 AND "accountNumber" = '500000001234' AND "status" = 'Processing'`,
          '"OffRampTransaction" needs exactly one new "Processing" row of yours, with the right account number and a positive amount.',
        ),
        noNewRows(
          `"LedgerEntry"`,
          "The money is only held, so it does not belong in the ledger yet.",
        ),
        ...onlyWalletsOf([userId]),
      ],
    },
  },
  {
    id: "settle-withdrawal",
    app: "wallet",
    level: "Move money",
    title: "Settle a withdrawal",
    story: `The bank has paid out your ₹300 withdrawal with reference ${SETTLED_WITHDRAWAL}. Mark it "Success", let go of the held money, and add a "Withdrawal" row to the ledger. Another withdrawal is still waiting, so leave that one alone.`,
    concept:
      'Settling is the moment money really moves. "amount" already went down when the money was held, so now only "locked" goes down. Taking it from both would charge the customer twice.',
    tables: ["OffRampTransaction", "Balance", "LedgerEntry", "bank.BankPayout"],
    hints: [
      'Look at your "Balance" row first: the money waits in "locked".',
      'Three changes belong in one transaction: the status, "locked", and a new ledger row.',
      'The ledger row has -30000, and "balanceAfter" is "amount" plus "locked" after the change.',
    ],
    setup: (userId) => sql`
      ${openWallet(ASHA, 50000)}
      ${topUp(userId, 200000)}
      ${holdWithdrawal({ owner: { userId }, reference: SETTLED_WITHDRAWAL, accountNumber: "500000001234", amount: 30000 })}
      ${holdWithdrawal({ owner: { userId }, reference: OPEN_WITHDRAWAL, accountNumber: "500000001234", amount: 45000 })}
      INSERT INTO bank."BankPayout" ("reference", "accountNumber", "amount", "status")
      VALUES ('${SETTLED_WITHDRAWAL}', '500000001234', 30000, 'Settled');
    `,
    solution: () => sql`
      -- A repeat finds no "Processing" row, so it changes nothing
      WITH settled AS (
        UPDATE "OffRampTransaction"
        SET "status" = 'Success'
        WHERE "reference" = '${SETTLED_WITHDRAWAL}'
          AND "status" = 'Processing'
        RETURNING "userId", "amount"
      ),
      released AS (
        UPDATE "Balance"
        SET "locked" = "Balance"."locked" - settled."amount"
        FROM settled
        WHERE "Balance"."userId" = settled."userId"
        RETURNING "Balance"."userId", "Balance"."amount" + "Balance"."locked" AS "total"
      )
      INSERT INTO "LedgerEntry" ("userId", "type", "amount", "balanceAfter", "description")
      SELECT settled."userId", 'Withdrawal', -settled."amount", released."total", 'To account ending 1234'
      FROM settled
      JOIN released ON released."userId" = settled."userId";
    `,
    check: {
      kind: "change",
      expect: (userId) => [
        {
          isMet: `(SELECT "status" = 'Success' FROM "OffRampTransaction" WHERE "reference" = '${SETTLED_WITHDRAWAL}')`,
          feedback: 'The withdrawal the bank paid out should be "Success".',
        },
        untouched(
          `"OffRampTransaction"`,
          "Another withdrawal changed too. The bank has not paid that one.",
          `"reference" <> '${SETTLED_WITHDRAWAL}'`,
        ),
        ...walletChanged(userId, { amount: 0, locked: -30000 }, "your"),
        ...entryAdded(userId, { type: "Withdrawal", amount: -30000 }, "your"),
        ...onlyWalletsOf([userId]),
      ],
    },
  },
  {
    id: "deposit-once",
    app: "wallet",
    level: "Move money",
    title: "Credit a deposit only once",
    story: `The bank approved your ₹1,500 deposit with token ${REPEATED_DEPOSIT}, but its message arrived twice. Mark the deposit "Success", add the money and write the ledger row, all in one run. The check tries your last run twice on fresh data, and the second time must change nothing.`,
    concept:
      'Banks repeat a webhook (a message from one server to another) when they are not sure it arrived. So the receiver must be idempotent, which means a repeat has no effect. The usual way is to change the status only if it is still "Processing", and to move money only if that worked.',
    tables: [
      "OnRampTransaction",
      "Balance",
      "LedgerEntry",
      "bank.WebhookDelivery",
    ],
    hints: [
      "Let the status decide: an UPDATE with \"status\" = 'Processing' in its WHERE finds a row only the first time.",
      "UPDATE ... RETURNING gives you the rows it changed. In a WITH query, the next step can use them.",
      'WITH settled AS (UPDATE ... RETURNING ...), credited AS (UPDATE "Balance" ... FROM settled ... RETURNING ...) INSERT INTO "LedgerEntry" ... SELECT ... FROM settled JOIN credited ...',
    ],
    setup: (userId) => sql`
      ${openWallet(ASHA, 50000)}
      ${addDeposit({ userId, token: REPEATED_DEPOSIT, amount: 150000, status: "Processing", bankStatus: "Approved" })}
      ${addDeposit({ userId, token: OTHER_DEPOSIT, amount: 70000, status: "Processing", bankStatus: "Pending" })}
      ${addWebhook({ type: "payment.captured", reference: REPEATED_DEPOSIT, amount: 150000, status: "Delivered", attempts: 1, dueIn: "-2 minutes" })}
      ${addWebhook({ type: "payment.captured", reference: REPEATED_DEPOSIT, amount: 150000, status: "Delivered", attempts: 2, dueIn: "-1 minute" })}
    `,
    solution: () => settleDeposit(REPEATED_DEPOSIT),
    check: {
      kind: "change",
      isRepeated: true,
      expect: (userId) => [
        {
          isMet: `(SELECT "status" = 'Success' FROM "OnRampTransaction" WHERE "token" = '${REPEATED_DEPOSIT}')`,
          feedback: 'The approved deposit should be "Success".',
        },
        ...depositsCredited(userId),
      ],
    },
  },
  {
    id: "refund-double-charge",
    app: "wallet",
    level: "Fix an incident",
    title: "Refund a double charge",
    story:
      'You paid Corner Cafe twice for "Order 207", ₹450 each time. Give one payment back: take it from the merchant\'s "balance", add it to yours, and add a ledger row. This app has no refund type or status, so use "MerchantPayment" with a positive amount, and set one of the two payment requests to "Cancelled".',
    concept:
      "A refund is a new payment in the other direction. The first two ledger rows stay, because auditors and customers need to see what really happened. The refund must come out of the merchant's money, or the company pays for it.",
    tables: ["PaymentRequest", "Merchant", "Balance", "LedgerEntry"],
    hints: [
      'Find the two requests with the same "description", and pick the "id" of one.',
      "Four changes belong in one transaction: the request, the merchant, your balance and your ledger.",
      "Never delete or edit a ledger row. The refund row has 45000, and the payments keep -45000.",
    ],
    setup: (userId) => sql`
      ${openShop("Corner Cafe", CAFE)}
      ${openShop("Book Barn", "books@example.test")}
      ${earn(merchantIdOf("books@example.test"), 90000)}
      ${topUp(userId, 200000)}
      ${addRequests([
        {
          id: EARLIER_CHARGE,
          merchantId: merchantIdOf(CAFE),
          amount: 45000,
          description: "Order 198",
          payerId: userId,
          createdAt: `${NOW} - interval '10 minutes'`,
        },
        {
          id: FIRST_CHARGE,
          merchantId: merchantIdOf(CAFE),
          amount: 45000,
          description: "Order 207",
          payerId: userId,
          createdAt: `${NOW} - interval '20 seconds'`,
        },
        {
          id: SECOND_CHARGE,
          merchantId: merchantIdOf(CAFE),
          amount: 45000,
          description: "Order 207",
          payerId: userId,
        },
      ])}
      ${post(userId, "MerchantPayment", -45000, "Order 198")}
      ${post(userId, "MerchantPayment", -45000, "Order 207")}
      ${post(userId, "MerchantPayment", -45000, "Order 207")}
      ${earn(merchantIdOf(CAFE), 135000)}
    `,
    solution: () => refundRequest(SECOND_CHARGE, "Refund for Order 207"),
    check: {
      kind: "change",
      expect: (userId) => [
        {
          isMet: `(SELECT count(*) FILTER (WHERE "status" = 'Paid') = 1 AND count(*) FILTER (WHERE "status" = 'Cancelled') = 1 FROM "PaymentRequest" WHERE "id" IN ('${FIRST_CHARGE}', '${SECOND_CHARGE}'))`,
          feedback:
            'Of the two requests for Order 207, one should be "Cancelled" and the other should stay "Paid".',
        },
        untouched(
          `"PaymentRequest"`,
          "A payment request for another order changed too.",
          `"id" NOT IN ('${FIRST_CHARGE}', '${SECOND_CHARGE}')`,
        ),
        ...merchantChanged(
          merchantIdOf(CAFE),
          { balance: -45000 },
          "Corner Cafe",
        ),
        untouched(
          `"Merchant"`,
          "Another merchant changed too. Check the WHERE of your UPDATE.",
          `"email" <> '${CAFE}'`,
        ),
        ...walletChanged(userId, { amount: 45000 }, "your"),
        ...entryAdded(
          userId,
          { type: "MerchantPayment", amount: 45000 },
          "your",
        ),
        ...onlyWalletsOf([userId]),
      ],
    },
  },
  {
    id: "reconcile-deposits",
    app: "wallet",
    level: "Fix an incident",
    title: "Find the lost deposit",
    story:
      'The bank took ₹1,200 from your account, but your wallet never got it. Compare "OnRampTransaction" with bank."BankPayment" to find the deposit the bank "Approved" while the wallet still says "Processing". Then mark it "Success", add the money and write the ledger row.',
    concept:
      "Comparing your records with the bank's is called reconciliation, and payment companies do it every day. Messages get lost, so the bank's record decides. A deposit the bank has not approved must stay as it is, even if it looks stuck.",
    tables: ["OnRampTransaction", "bank.BankPayment", "Balance", "LedgerEntry"],
    hints: [
      'A deposit\'s "token" is the "id" of the payment at the bank. One is text and the other is a uuid, so join on "token" = "id"::text.',
      "Join the two tables and look for rows where the two statuses disagree.",
      'Once you have the token, settle it like any deposit: status, balance and a "Deposit" row in the ledger, together.',
    ],
    setup: (userId) => sql`
      ${openWallet(ASHA, 50000)}
      ${addDeposit({ userId, token: CREDITED_DEPOSIT, amount: 80000, status: "Success", bankStatus: "Approved" })}
      ${topUp(userId, 80000)}
      ${addDeposit({ userId, token: LOST_DEPOSIT, amount: 120000, status: "Processing", bankStatus: "Approved" })}
      ${addWebhook({ type: "payment.captured", reference: LOST_DEPOSIT, amount: 120000, status: "Dead", attempts: 10, dueIn: "-1 minute" })}
      ${addDeposit({ userId, token: UNPAID_DEPOSIT, amount: 120000, status: "Processing", bankStatus: "Pending" })}
    `,
    solution: (userId) => sql`
      -- Find it
      SELECT deposit."token", deposit."amount", deposit."status", payment."status" AS "bankStatus"
      FROM "OnRampTransaction" deposit
      JOIN bank."BankPayment" payment ON payment."id"::text = deposit."token"
      WHERE deposit."userId" = ${userId}
        AND deposit."status" = 'Processing'
        AND payment."status" = 'Approved';

      -- Fix it, with the token from above
      ${settleDeposit(LOST_DEPOSIT).replaceAll("\n", "\n      ")}
    `,
    check: {
      kind: "change",
      expect: (userId) => [
        {
          isMet: `(SELECT "status" = 'Success' FROM "OnRampTransaction" WHERE "token" = '${LOST_DEPOSIT}')`,
          feedback:
            'The deposit the bank approved is still not "Success" in the wallet.',
        },
        ...depositsCredited(userId),
      ],
    },
  },
];
