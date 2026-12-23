import type { BankClient } from "@repo/shared/bank-client";
import { findStaleWithdrawals, submitWithdrawal } from "@repo/wallet";

const INTERVAL_MS = 60_000;
const STALE_AFTER_MS = 2 * 60_000;
const BATCH_SIZE = 50;

export const reconcileWithdrawals = async (
  bank: Pick<BankClient, "submitPayout">,
  olderThan = new Date(Date.now() - STALE_AFTER_MS),
) => {
  for (const withdrawal of await findStaleWithdrawals(olderThan, BATCH_SIZE)) {
    await submitWithdrawal(bank, withdrawal);
  }
};

export const startReconciler = (bank: BankClient) =>
  setInterval(() => {
    reconcileWithdrawals(bank).catch(console.error);
  }, INTERVAL_MS);
