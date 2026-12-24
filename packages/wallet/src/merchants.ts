import { db, requireRow } from "@repo/db/client";
import { isUniqueViolation } from "@repo/db/errors";
import {
  merchants,
  offRampTransactions,
  paymentRequests,
} from "@repo/db/schema";
import { traced } from "@repo/trace";
import { and, desc, eq, getTableColumns } from "drizzle-orm";
import { WalletError } from "./errors";
import { assertAmount, postEntry, updateMerchantBalance } from "./ledger";

const RECENT_REQUESTS = 50;
const RECENT_WITHDRAWALS = 10;

type NewMerchant = { name: string; email: string; passwordHash: string };
type NewPaymentRequest = {
  merchantId: number;
  amount: number;
  description: string;
};

export const registerMerchant = traced(
  "registerMerchant",
  "Saves a merchant account",
  async ({ passwordHash, ...details }: NewMerchant) => {
    try {
      return requireRow(
        await db
          .insert(merchants)
          .values({ ...details, password: passwordHash })
          .returning({ id: merchants.id }),
      );
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new WalletError("An account with this email already exists");
      }
      throw error;
    }
  },
);

export const createPaymentRequest = traced(
  "createPaymentRequest",
  "Saves an open payment request",
  async (request: NewPaymentRequest) => {
    assertAmount(request.amount);
    return requireRow(
      await db
        .insert(paymentRequests)
        .values(request)
        .returning({ id: paymentRequests.id }),
    );
  },
);

export const cancelPaymentRequest = traced(
  "cancelPaymentRequest",
  "Closes an open request",
  async (merchantId: number, id: string) => {
    const { rowCount } = await db
      .update(paymentRequests)
      .set({ status: "Cancelled" })
      .where(
        and(
          eq(paymentRequests.id, id),
          eq(paymentRequests.merchantId, merchantId),
          eq(paymentRequests.status, "Open"),
        ),
      );
    if (!rowCount) throw new WalletError("This request is no longer open");
  },
);

export const getPaymentRequests = traced(
  "getPaymentRequests",
  "Loads the latest requests",
  (merchantId: number) =>
    db
      .select()
      .from(paymentRequests)
      .where(eq(paymentRequests.merchantId, merchantId))
      .orderBy(desc(paymentRequests.createdAt))
      .limit(RECENT_REQUESTS),
);

export const getPaymentRequest = traced(
  "getPaymentRequest",
  "Loads one request and its merchant",
  async (id: string) => {
    const [request] = await db
      .select({
        ...getTableColumns(paymentRequests),
        merchant: { name: merchants.name, email: merchants.email },
      })
      .from(paymentRequests)
      .innerJoin(merchants, eq(merchants.id, paymentRequests.merchantId))
      .where(eq(paymentRequests.id, id));
    return request;
  },
);

export const payPaymentRequest = traced(
  "payPaymentRequest",
  "Marks the request paid and moves the money",
  (userId: number, id: string) =>
    db.transaction(async (tx) => {
      const [request] = await tx
        .update(paymentRequests)
        .set({ status: "Paid", payerId: userId })
        .where(
          and(eq(paymentRequests.id, id), eq(paymentRequests.status, "Open")),
        )
        .returning();
      if (!request) throw new WalletError("This request is no longer open");
      const { merchantId, amount, description } = request;
      await postEntry(tx, {
        userId,
        type: "MerchantPayment",
        amount: -amount,
        description,
      });
      await updateMerchantBalance(tx, merchantId, { amount });
    }),
);

export const getMerchantWithdrawals = traced(
  "getMerchantWithdrawals",
  "Loads the latest withdrawals",
  (merchantId: number) =>
    db
      .select()
      .from(offRampTransactions)
      .where(eq(offRampTransactions.merchantId, merchantId))
      .orderBy(desc(offRampTransactions.startTime))
      .limit(RECENT_WITHDRAWALS),
);
