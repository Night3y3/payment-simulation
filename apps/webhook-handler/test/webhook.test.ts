import { randomInt, randomUUID } from "node:crypto";
import { db } from "@repo/db/client";
import { offRampTransactions, onRampTransactions } from "@repo/db/schema";
import type { BankEvent } from "@repo/shared/bank-contract";
import { SIGNATURE_HEADER, signWebhook } from "@repo/shared/webhook-signature";
import {
  getBalance,
  openDeposit,
  registerUser,
  requestWithdrawal,
  settleDeposit,
} from "@repo/wallet";
import { eq } from "drizzle-orm";
import request from "supertest";
import { afterAll, describe, expect, it, vi } from "vitest";
import { app } from "../src/app";
import { config } from "../src/config";
import { reconcileDeposits, reconcileWithdrawals } from "../src/reconciler";

afterAll(() => db.$client.end());

const createDeposit = async (amount = 500) => {
  const { id: userId } = await registerUser({
    name: "Test",
    number: `7${randomInt(1e9).toString().padStart(9, "0")}`,
    passwordHash: "unused",
  });
  const token = randomUUID();
  await openDeposit({ userId, token, amount, provider: "Test" });
  return { userId, token };
};

const createWithdrawal = async (amount = 500) => {
  const { userId, token } = await createDeposit(amount);
  await settleDeposit(token, amount);
  const { reference } = await requestWithdrawal({
    userId,
    accountNumber: "500000000001",
    amount,
  });
  return { userId, reference };
};

const post = (body: string, signature: string) =>
  request(app)
    .post(config.path)
    .set("content-type", "application/json")
    .set(SIGNATURE_HEADER, signature)
    .send(body);

const deliver = (event: BankEvent) => {
  const body = JSON.stringify(event);
  return post(body, signWebhook(config.webhookSecret, body));
};

describe("webhook", () => {
  it("rejects unsigned and wrongly signed events", async () => {
    const { userId, token } = await createDeposit();
    const body = JSON.stringify({
      type: "payment.captured",
      data: { reference: token, amount: 500 },
    });
    await post(body, signWebhook("another-secret", body)).expect(401);
    await post(body, "").expect(401);
    expect((await getBalance(userId)).amount).toBe(0);
  });

  it("rejects events it does not understand", async () => {
    await post("{", signWebhook(config.webhookSecret, "{")).expect(400);
  });

  it("credits a captured payment once across repeated deliveries", async () => {
    const { userId, token } = await createDeposit();
    const event: BankEvent = {
      type: "payment.captured",
      data: { reference: token, amount: 500 },
    };
    await Promise.all([deliver(event).expect(200), deliver(event).expect(200)]);
    await deliver(event).expect(200, { result: "duplicate" });
    expect((await getBalance(userId)).amount).toBe(500);
  });

  it("asks for a retry when the payment is unknown or the amount differs", async () => {
    const { token } = await createDeposit();
    await deliver({
      type: "payment.captured",
      data: { reference: token, amount: 501 },
    }).expect(409);
    await deliver({
      type: "payment.captured",
      data: { reference: randomUUID(), amount: 500 },
    }).expect(404);
  });

  it("settles and reverses withdrawals", async () => {
    const [settled, failed] = await Promise.all([
      createWithdrawal(),
      createWithdrawal(),
    ]);
    await deliver({
      type: "payout.settled",
      data: { reference: settled.reference, amount: 500 },
    }).expect(200);
    await deliver({
      type: "payout.failed",
      data: { reference: failed.reference, amount: 500, reason: "Not found" },
    }).expect(200);

    expect(await getBalance(settled.userId)).toEqual({ amount: 0, locked: 0 });
    expect(await getBalance(failed.userId)).toEqual({ amount: 500, locked: 0 });
  });
});

describe("reconciler", () => {
  const backdate = (reference: string) =>
    db
      .update(offRampTransactions)
      .set({ startTime: new Date(0) })
      .where(eq(offRampTransactions.reference, reference));

  it("resubmits only withdrawals that are still waiting", async () => {
    const [stale, recent] = await Promise.all([
      createWithdrawal(),
      createWithdrawal(),
    ]);
    await backdate(stale.reference);
    const submitPayout = vi.fn().mockResolvedValue("accepted");
    await reconcileWithdrawals({ submitPayout }, new Date(1));

    const references = submitPayout.mock.calls.map(
      ([{ reference }]) => reference,
    );
    expect(references).toContain(stale.reference);
    expect(references).not.toContain(recent.reference);
  });

  it("keeps going when one withdrawal cannot be submitted", async () => {
    const [stuck, next] = await Promise.all([
      createWithdrawal(),
      createWithdrawal(),
    ]);
    await Promise.all([backdate(stuck.reference), backdate(next.reference)]);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const submitPayout = vi.fn(async ({ reference }: { reference: string }) => {
      if (reference === stuck.reference) throw new Error("HTTP 500");
      return reference === next.reference ? "rejected" : "accepted";
    });
    await reconcileWithdrawals({ submitPayout }, new Date(1));
    expect(await getBalance(next.userId)).toEqual({ amount: 500, locked: 0 });
  });

  it("returns the money when the bank rejects a payout", async () => {
    const { userId, reference } = await createWithdrawal();
    await backdate(reference);
    await reconcileWithdrawals(
      { submitPayout: vi.fn().mockResolvedValue("rejected") },
      new Date(1),
    );
    expect(await getBalance(userId)).toEqual({ amount: 500, locked: 0 });
  });

  it("asks the bank to resend events for deposits still waiting", async () => {
    const [stale, recent] = await Promise.all([
      createDeposit(),
      createDeposit(),
    ]);
    await db
      .update(onRampTransactions)
      .set({ startTime: new Date(0) })
      .where(eq(onRampTransactions.token, stale.token));
    const resendPaymentEvents = vi.fn().mockResolvedValue(undefined);
    await reconcileDeposits({ resendPaymentEvents }, new Date(1));

    expect(resendPaymentEvents).toHaveBeenCalledWith(stale.token);
    expect(resendPaymentEvents).not.toHaveBeenCalledWith(recent.token);
  });
});
