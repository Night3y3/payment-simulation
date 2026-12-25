import { NOW, sql } from "./sql";

/** Real phone numbers have 10 digits, so these can never clash with one */
export const ASHA = { name: "Asha Rao", number: "90001" };
export const ROHAN = { name: "Rohan Mehta", number: "90002" };
type Person = typeof ASHA;

export const idOf = ({ number }: Person) =>
  `(SELECT "id" FROM "User" WHERE "number" = '${number}')`;

export const merchantIdOf = (email: string) =>
  `(SELECT "id" FROM "Merchant" WHERE "email" = '${email}')`;

export const accountIdOf = (customerId: number | string) =>
  `(SELECT "id" FROM bank."BankAccount" WHERE "customerId" = ${customerId})`;

/** Changes a wallet and its ledger together, the way the app does */
export const post = (
  userId: number | string,
  type: string,
  amount: number,
  description: string,
  createdAt = NOW,
) => sql`
  WITH changed AS (
    UPDATE "Balance" SET "amount" = "amount" + ${amount}
    WHERE "userId" = ${userId}
    RETURNING *
  )
  INSERT INTO "LedgerEntry"
    ("userId", "type", "amount", "balanceAfter", "description", "createdAt")
  SELECT "userId", '${type}', ${amount}, "amount" + "locked", '${description}', ${createdAt}
  FROM changed;
`;

export const openWallet = (person: Person, amount: number, createdAt = NOW) =>
  sql`
    INSERT INTO "User" ("name", "number", "password")
    VALUES ('${person.name}', '${person.number}', '[hidden]');
    INSERT INTO "Balance" ("userId", "amount", "locked")
    VALUES (${idOf(person)}, 0, 0);
    ${post(idOf(person), "OpeningBalance", amount, "Opening balance", createdAt)}
  `;

export const topUp = (userId: number, amount: number) =>
  post(userId, "Deposit", amount, "From Passbook Bank");

export const openShop = (name: string, email: string) => sql`
  INSERT INTO "Merchant" ("name", "email", "password")
  VALUES ('${name}', '${email}', '[hidden]');
`;

export const earn = (merchantId: number | string, amount: number) => sql`
  UPDATE "Merchant" SET "balance" = "balance" + ${amount}
  WHERE "id" = ${merchantId};
`;

interface Request {
  id?: string;
  merchantId: number | string;
  amount: number;
  description: string;
  status?: "Open" | "Paid" | "Cancelled";
  payerId?: number | string;
  createdAt?: string;
}

export const addRequests = (requests: Request[]) => sql`
  INSERT INTO "PaymentRequest"
    ("id", "merchantId", "amount", "description", "status", "payerId", "createdAt")
  VALUES ${requests
    .map(
      ({
        id,
        merchantId,
        amount,
        description,
        status = "Paid",
        payerId = "NULL",
        createdAt = NOW,
      }) =>
        `(${id ? `'${id}'` : "gen_random_uuid()"}, ${merchantId}, ${amount}, '${description}', '${status}', ${payerId}, ${createdAt})`,
    )
    .join(", ")};
`;

interface Withdrawal {
  owner: { userId: number } | { merchantId: number };
  reference: string;
  accountNumber: string;
  amount: number;
}

/** Holds the money and notes the withdrawal, the way the app does */
export const holdWithdrawal = ({
  owner,
  reference,
  accountNumber,
  amount,
}: Withdrawal) => {
  const [column, id, hold] =
    "userId" in owner
      ? [
          "userId",
          owner.userId,
          `UPDATE "Balance" SET "amount" = "amount" - ${amount}, "locked" = "locked" + ${amount} WHERE "userId" = ${owner.userId};`,
        ]
      : [
          "merchantId",
          owner.merchantId,
          `UPDATE "Merchant" SET "balance" = "balance" - ${amount}, "locked" = "locked" + ${amount} WHERE "id" = ${owner.merchantId};`,
        ];
  return sql`
    ${hold}
    INSERT INTO "OffRampTransaction"
      ("reference", "accountNumber", "amount", "${column}")
    VALUES ('${reference}', '${accountNumber}', ${amount}, ${id});
  `;
};

interface Deposit {
  userId: number;
  token: string;
  amount: number;
  status: "Processing" | "Success" | "Failure";
  bankStatus: "Pending" | "Approved" | "Declined";
}

/** The same deposit as the wallet and the bank each see it */
export const addDeposit = ({
  userId,
  token,
  amount,
  status,
  bankStatus,
}: Deposit) => sql`
  INSERT INTO "OnRampTransaction"
    ("userId", "token", "provider", "amount", "status", "startTime")
  VALUES (${userId}, '${token}', 'Passbook Bank', ${amount}, '${status}', ${NOW});
  INSERT INTO bank."BankPayment"
    ("id", "amount", "returnUrl", "status", "expiresAt")
  VALUES ('${token}', ${amount}, '/transfer', '${bankStatus}', ${NOW} + interval '15 minutes');
`;

interface Webhook {
  type: "payment.captured" | "payment.failed" | "payout.settled";
  reference: string;
  amount: number;
  status: "Pending" | "Delivered" | "Dead";
  attempts: number;
  /** How long until the next try, as a Postgres interval */
  dueIn: string;
}

export const addWebhook = ({
  type,
  reference,
  amount,
  status,
  attempts,
  dueIn,
}: Webhook) => sql`
  INSERT INTO bank."WebhookDelivery"
    ("id", "reference", "payload", "status", "attempts", "nextAttemptAt", "lastError")
  VALUES (
    gen_random_uuid(), '${reference}',
    '${JSON.stringify({ type, data: { reference, amount } })}',
    '${status}', ${attempts}, ${NOW} + interval '${dueIn}',
    ${status === "Delivered" ? "NULL" : "'Received HTTP 500'"}
  );
`;

export const postToAccount = (
  accountId: string,
  amount: number,
  description: string,
) => sql`
  WITH changed AS (
    UPDATE bank."BankAccount" SET "balance" = "balance" + ${amount}
    WHERE "id" = ${accountId}
    RETURNING *
  )
  INSERT INTO bank."BankEntry"
    ("accountId", "amount", "balanceAfter", "description")
  SELECT "id", ${amount}, "balance", '${description}' FROM changed;
`;

/** The copy holds only the newest entries, so one row stands in for the older ones */
export const addEarlierEntries = (customerId: number) => sql`
  INSERT INTO bank."BankEntry"
    ("id", "accountId", "amount", "balanceAfter", "description", "createdAt")
  SELECT
    min(e."id") - 1, a."id", a."balance" - sum(e."amount"),
    a."balance" - sum(e."amount"), 'Earlier entries', min(e."createdAt")
  FROM bank."BankAccount" a
  JOIN bank."BankEntry" e ON e."accountId" = a."id"
  WHERE a."customerId" = ${customerId}
  GROUP BY a."id"
  HAVING a."balance" <> sum(e."amount");
`;

const customerIdOf = (code: string) =>
  `(SELECT "id" FROM bank."BankCustomer" WHERE "phone" = '${code}')`;

export const accountOf = ({ number }: Person) =>
  accountIdOf(customerIdOf(number));

export const openAccount = ({ name, number }: Person) => sql`
  INSERT INTO bank."BankCustomer"
    ("fullName", "email", "phone", "passwordHash", "verifiedAt")
  VALUES ('${name}', '${number}@example.test', '${number}', '[hidden]', ${NOW});
  INSERT INTO bank."BankAccount" ("accountNumber", "balance", "customerId")
  VALUES ('PRACTICE-${number}', 0, ${customerIdOf(number)});
`;
