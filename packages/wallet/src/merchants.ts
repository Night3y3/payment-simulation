import { db } from "@repo/db/client";
import { isUniqueViolation, WalletError } from "./errors";
import { assertAmount, postEntry, updateMerchantBalance } from "./ledger";

const RECENT_REQUESTS = 50;

type NewMerchant = { name: string; email: string; passwordHash: string };
type NewPaymentRequest = {
  merchantId: number;
  amount: number;
  description: string;
};

export const registerMerchant = async ({
  passwordHash,
  ...details
}: NewMerchant) => {
  try {
    return await db.merchant.create({
      data: { ...details, password: passwordHash },
      select: { id: true },
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new WalletError("An account with this email already exists");
    }
    throw error;
  }
};

export const createPaymentRequest = (request: NewPaymentRequest) => {
  assertAmount(request.amount);
  return db.paymentRequest.create({ data: request });
};

export const cancelPaymentRequest = async (merchantId: number, id: string) => {
  const { count } = await db.paymentRequest.updateMany({
    where: { id, merchantId, status: "Open" },
    data: { status: "Cancelled" },
  });
  if (!count) throw new WalletError("This request is no longer open");
};

export const getPaymentRequests = (merchantId: number) =>
  db.paymentRequest.findMany({
    where: { merchantId },
    orderBy: { createdAt: "desc" },
    take: RECENT_REQUESTS,
  });

export const getPaymentRequest = (id: string) =>
  db.paymentRequest.findUnique({
    where: { id },
    include: { merchant: { select: { name: true, email: true } } },
  });

export const payPaymentRequest = (userId: number, id: string) =>
  db.$transaction(async (tx) => {
    const [request] = await tx.paymentRequest.updateManyAndReturn({
      where: { id, status: "Open" },
      data: { status: "Paid", payerId: userId },
    });
    if (!request) throw new WalletError("This request is no longer open");
    const { merchantId, amount, description } = request;
    await postEntry(tx, {
      userId,
      type: "MerchantPayment",
      amount: -amount,
      description,
    });
    await updateMerchantBalance(tx, merchantId, { amount });
  });

export const getMerchantWithdrawals = (merchantId: number, limit = 10) =>
  db.offRampTransaction.findMany({
    where: { merchantId },
    orderBy: { startTime: "desc" },
    take: limit,
  });
