import { sql } from "./sql";

/** Gives a paid request back to its payer. A repeat finds nothing to give back */
export const refundRequest = (requestId: string, description: string) => sql`
  -- A repeat finds no "Paid" row, so it changes nothing
  WITH refunded AS (
    UPDATE "PaymentRequest"
    SET "status" = 'Cancelled'
    WHERE "id" = '${requestId}'
      AND "status" = 'Paid'
    RETURNING "merchantId", "payerId", "amount"
  ),
  charged AS (
    UPDATE "Merchant"
    SET "balance" = "Merchant"."balance" - refunded."amount"
    FROM refunded
    WHERE "Merchant"."id" = refunded."merchantId"
  ),
  credited AS (
    UPDATE "Balance"
    SET "amount" = "Balance"."amount" + refunded."amount"
    FROM refunded
    WHERE "Balance"."userId" = refunded."payerId"
    RETURNING "Balance"."userId", "Balance"."amount" + "Balance"."locked" AS "total"
  )
  INSERT INTO "LedgerEntry" ("userId", "type", "amount", "balanceAfter", "description")
  SELECT credited."userId", 'MerchantPayment', refunded."amount", credited."total", '${description}'
  FROM refunded
  JOIN credited ON credited."userId" = refunded."payerId";
`;

export const settleDeposit = (token: string) => sql`
  WITH settled AS (
    UPDATE "OnRampTransaction"
    SET "status" = 'Success'
    WHERE "token" = '${token}'
      AND "status" = 'Processing'
    RETURNING "userId", "amount", "provider"
  ),
  credited AS (
    UPDATE "Balance"
    SET "amount" = "Balance"."amount" + settled."amount"
    FROM settled
    WHERE "Balance"."userId" = settled."userId"
    RETURNING "Balance"."userId", "Balance"."amount" + "Balance"."locked" AS "total"
  )
  INSERT INTO "LedgerEntry" ("userId", "type", "amount", "balanceAfter", "description")
  SELECT settled."userId", 'Deposit', settled."amount", credited."total", 'From ' || settled."provider"
  FROM settled
  JOIN credited ON credited."userId" = settled."userId";
`;
