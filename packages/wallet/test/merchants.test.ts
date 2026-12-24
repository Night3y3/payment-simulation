import { randomUUID } from "node:crypto";
import { db, requireRow } from "@repo/db/client";
import { merchants } from "@repo/db/schema";
import { eq } from "drizzle-orm";
import { afterAll, expect, it } from "vitest";
import {
  cancelPaymentRequest,
  createPaymentRequest,
  failWithdrawal,
  getBalance,
  payPaymentRequest,
  registerMerchant,
  requestWithdrawal,
  settleWithdrawal,
} from "../src";
import { createUser, ledgerTotal } from "./helpers";

afterAll(() => db.$client.end());

const createRequest = async (amount = 300) => {
  const { id: merchantId } = await registerMerchant({
    name: "Shop",
    email: `${randomUUID()}@paysim.test`,
    passwordHash: "unused",
  });
  const { id } = await createPaymentRequest({
    merchantId,
    amount,
    description: "Tea",
  });
  return { merchantId, id };
};

const merchantBalances = async (id: number) =>
  requireRow(
    await db
      .select({ balance: merchants.balance, locked: merchants.locked })
      .from(merchants)
      .where(eq(merchants.id, id)),
  );

it("is paid once when two people pay at the same time", async () => {
  const [{ merchantId, id }, a, b] = await Promise.all([
    createRequest(),
    createUser(1000),
    createUser(1000),
  ]);
  const results = await Promise.allSettled([
    payPaymentRequest(a.id, id),
    payPaymentRequest(b.id, id),
  ]);

  expect(results.map(({ status }) => status).sort()).toEqual([
    "fulfilled",
    "rejected",
  ]);
  expect((await merchantBalances(merchantId)).balance).toBe(300);
  const totals = await Promise.all([ledgerTotal(a.id), ledgerTotal(b.id)]);
  expect(totals.sort()).toEqual([1000, 700]);
});

it("stays open when the payer cannot afford it", async () => {
  const [{ merchantId, id }, poor, rich] = await Promise.all([
    createRequest(),
    createUser(100),
    createUser(1000),
  ]);
  await expect(payPaymentRequest(poor.id, id)).rejects.toThrow("Insufficient");
  expect((await merchantBalances(merchantId)).balance).toBe(0);
  await payPaymentRequest(rich.id, id);
  expect((await getBalance(rich.id)).amount).toBe(700);
});

it("cannot be paid once cancelled, or cancelled by another merchant", async () => {
  const [request, other, payer] = await Promise.all([
    createRequest(),
    createRequest(),
    createUser(1000),
  ]);
  await expect(
    cancelPaymentRequest(other.merchantId, request.id),
  ).rejects.toThrow("no longer open");
  await cancelPaymentRequest(request.merchantId, request.id);
  await expect(payPaymentRequest(payer.id, request.id)).rejects.toThrow(
    "no longer open",
  );
});

it("holds a withdrawal until the bank settles or rejects it", async () => {
  const [{ merchantId, id }, payer] = await Promise.all([
    createRequest(1000),
    createUser(1000),
  ]);
  await payPaymentRequest(payer.id, id);
  const balances = () => merchantBalances(merchantId);
  const request = (amount: number) =>
    requestWithdrawal({ merchantId, accountNumber: "500000000001", amount });

  const settled = await request(700);
  expect(await balances()).toEqual({ balance: 300, locked: 700 });
  await expect(request(301)).rejects.toThrow("Insufficient balance");
  expect(await settleWithdrawal(settled.reference)).toBe("applied");
  expect(await settleWithdrawal(settled.reference)).toBe("duplicate");
  expect(await balances()).toEqual({ balance: 300, locked: 0 });

  const failed = await request(200);
  await failWithdrawal(failed.reference, "Bank account not found");
  expect(await balances()).toEqual({ balance: 300, locked: 0 });
});
