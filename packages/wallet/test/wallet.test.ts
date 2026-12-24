import { randomUUID } from "node:crypto";
import { db } from "@repo/db/client";
import { sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import {
  failDeposit,
  failWithdrawal,
  getBalance,
  getStatement,
  openDeposit,
  requestWithdrawal,
  settleDeposit,
  settleWithdrawal,
  transfer,
} from "../src";
import { createUser, ledgerTotal } from "./helpers";

afterAll(() => db.$client.end());

const countFulfilled = (results: PromiseSettledResult<unknown>[]) =>
  results.filter(({ status }) => status === "fulfilled").length;

describe("transfer", () => {
  it("moves money and records both sides", async () => {
    const [from, to] = await Promise.all([createUser(1000), createUser()]);
    await transfer({ fromUserId: from.id, toNumber: to.number, amount: 400 });

    expect(await getBalance(from.id)).toEqual({ amount: 600, locked: 0 });
    expect(await getBalance(to.id)).toEqual({ amount: 400, locked: 0 });
    expect(await ledgerTotal(from.id)).toBe(600);
    expect(await ledgerTotal(to.id)).toBe(400);
  });

  it.each([-100, 0, 0.5, Number.NaN, Number.MAX_SAFE_INTEGER])(
    "rejects an amount of %d",
    async (amount) => {
      const [from, to] = await Promise.all([createUser(1000), createUser(500)]);
      await expect(
        transfer({ fromUserId: from.id, toNumber: to.number, amount }),
      ).rejects.toThrow("Enter a valid amount");
      expect((await getBalance(to.id)).amount).toBe(500);
    },
  );

  it("rejects self transfers and unknown numbers", async () => {
    const user = await createUser(1000);
    await expect(
      transfer({ fromUserId: user.id, toNumber: user.number, amount: 100 }),
    ).rejects.toThrow("yourself");
    await expect(
      transfer({ fromUserId: user.id, toNumber: "0000000000", amount: 100 }),
    ).rejects.toThrow("No wallet");
  });

  it("never overspends under concurrency", async () => {
    const [from, to] = await Promise.all([createUser(1000), createUser()]);
    const results = await Promise.allSettled(
      Array.from({ length: 8 }, () =>
        transfer({ fromUserId: from.id, toNumber: to.number, amount: 300 }),
      ),
    );

    expect(countFulfilled(results)).toBe(3);
    expect((await getBalance(from.id)).amount).toBe(100);
    expect((await getBalance(to.id)).amount).toBe(900);
  });

  it("does not deadlock on opposing transfers", async () => {
    const [a, b] = await Promise.all([createUser(5000), createUser(5000)]);
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, (_, index) =>
        index % 2
          ? transfer({ fromUserId: a.id, toNumber: b.number, amount: 100 })
          : transfer({ fromUserId: b.id, toNumber: a.number, amount: 100 }),
      ),
    );

    expect(countFulfilled(results)).toBe(10);
    expect((await getBalance(a.id)).amount).toBe(5000);
    expect(await ledgerTotal(a.id)).toBe(5000);
  });
});

describe("deposits", () => {
  const open = async (amount = 500) => {
    const user = await createUser();
    const token = randomUUID();
    await openDeposit({ userId: user.id, token, amount, provider: "Test" });
    return { user, token };
  };

  it("credits once when the same event arrives concurrently", async () => {
    const { user, token } = await open();
    const results = await Promise.all(
      Array.from({ length: 5 }, () => settleDeposit(token, 500)),
    );

    expect(results.filter((result) => result === "applied")).toHaveLength(1);
    expect((await getBalance(user.id)).amount).toBe(500);
  });

  it("ignores a mismatched amount and unknown tokens", async () => {
    const { user, token } = await open();
    expect(await settleDeposit(token, 999)).toBe("mismatch");
    expect((await getBalance(user.id)).amount).toBe(0);
    expect(await settleDeposit(randomUUID(), 500)).toBe("unknown");
  });

  it("cannot settle after failing", async () => {
    const { user, token } = await open();
    expect(await failDeposit(token, "Declined")).toBe("applied");
    expect(await settleDeposit(token, 500)).toBe("duplicate");
    expect((await getBalance(user.id)).amount).toBe(0);
  });
});

describe("withdrawals", () => {
  const accountNumber = "123456789012";

  it("locks funds, then releases them to the bank", async () => {
    const { id } = await createUser(1000);
    const { reference } = await requestWithdrawal({
      userId: id,
      accountNumber,
      amount: 700,
    });
    expect(await getBalance(id)).toEqual({ amount: 300, locked: 700 });
    expect(await ledgerTotal(id)).toBe(1000);

    expect(await settleWithdrawal(reference)).toBe("applied");
    expect(await settleWithdrawal(reference)).toBe("duplicate");
    expect(await getBalance(id)).toEqual({ amount: 300, locked: 0 });
    expect(await ledgerTotal(id)).toBe(300);
  });

  it("returns locked funds when the bank rejects", async () => {
    const { id } = await createUser(1000);
    const { reference } = await requestWithdrawal({
      userId: id,
      accountNumber,
      amount: 700,
    });
    await failWithdrawal(reference, "Unknown account");
    expect(await getBalance(id)).toEqual({ amount: 1000, locked: 0 });
  });

  it("cannot withdraw locked funds", async () => {
    const { id } = await createUser(1000);
    await requestWithdrawal({ userId: id, accountNumber, amount: 700 });
    await expect(
      requestWithdrawal({ userId: id, accountNumber, amount: 400 }),
    ).rejects.toThrow("Insufficient balance");
  });
});

it("uses UTC whatever time zone the database is set to", async () => {
  const { rows } = await db.execute(sql`SHOW TimeZone`);
  expect(rows).toEqual([{ TimeZone: "UTC" }]);
});

it("pages through the statement newest first", async () => {
  const [from, to] = await Promise.all([createUser(1000), createUser()]);
  for (const amount of [1, 2, 3]) {
    await transfer({ fromUserId: from.id, toNumber: to.number, amount });
  }

  const first = await getStatement(to.id, { limit: 2 });
  expect(first.entries.map(({ amount }) => amount)).toEqual([3, 2]);
  const second = await getStatement(to.id, {
    limit: 2,
    before: first.nextCursor,
  });
  expect(second.entries.map(({ amount }) => amount)).toEqual([1]);
  expect(second.nextCursor).toBeUndefined();
});
