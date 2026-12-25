import { withoutValues } from "@repo/db/errors";
import type { BankClient } from "@repo/shared/bank-client";
import {
  findStaleDeposits,
  findStaleWithdrawals,
  submitWithdrawal,
} from "@repo/wallet";

const INTERVAL_MS = 60_000;
const STALE_AFTER_MS = 2 * 60_000;
const BATCH_SIZE = 50;

const staleBefore = () => new Date(Date.now() - STALE_AFTER_MS);

const runAll = async (tasks: Promise<unknown>[]) => {
  for (const result of await Promise.allSettled(tasks)) {
    if (result.status === "rejected")
      console.error(withoutValues(result.reason));
  }
};

export const reconcileWithdrawals = async (
  bank: Pick<BankClient, "submitPayout">,
  olderThan = staleBefore(),
) => {
  const withdrawals = await findStaleWithdrawals(olderThan, BATCH_SIZE);
  await runAll(
    withdrawals.map((withdrawal) => submitWithdrawal(bank, withdrawal)),
  );
};

export const reconcileDeposits = async (
  bank: Pick<BankClient, "resendPaymentEvents">,
  olderThan = staleBefore(),
) => {
  const tokens = await findStaleDeposits(olderThan, BATCH_SIZE);
  await runAll(tokens.map((token) => bank.resendPaymentEvents(token)));
};

export const startReconciler = (bank: BankClient) =>
  setInterval(() => {
    void runAll([reconcileWithdrawals(bank), reconcileDeposits(bank)]);
  }, INTERVAL_MS);
