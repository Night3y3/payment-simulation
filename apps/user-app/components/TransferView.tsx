"use client";

import { usePracticeData } from "@repo/practice/practice";
import { BANK_NAME } from "@repo/shared/bank-name";
import { ActionForm } from "@repo/ui/action-form";
import { Card, CardContent } from "@repo/ui/components/card";
import {
  type BankTransfer,
  BankTransferList,
} from "@repo/ui/bank-transfer-list";
import { Field } from "@repo/ui/field";
import { RefreshWhilePending } from "@repo/ui/refresh-while-pending";
import { WithdrawForm } from "@repo/ui/withdraw-form";
import { addMoney, withdraw } from "../lib/actions";

interface Transfers {
  available: number;
  deposits: BankTransfer[];
  withdrawals: BankTransfer[];
}

interface TransferViewProps {
  userId: number;
  real: Transfers;
}

export const TransferView = ({ userId, real }: TransferViewProps) => {
  const { available, deposits, withdrawals } = usePracticeData(
    "transfers",
    real,
    async (db) => {
      const { readBalance, selectRecentDeposits, selectRecentWithdrawals } =
        await import("@repo/wallet/reads");
      const [{ amount }, deposits, withdrawals] = await Promise.all([
        readBalance(db, userId),
        selectRecentDeposits(db, userId),
        selectRecentWithdrawals(db, userId),
      ]);
      return { available: amount, deposits, withdrawals };
    },
  );
  const isPending = [...deposits, ...withdrawals].some(
    ({ status }) => status === "Processing",
  );

  return (
    <>
      {isPending && <RefreshWhilePending />}
      <h1 className="mb-8">Bank transfers</h1>
      <div className="grid items-start gap-6 md:grid-cols-2">
        <section>
          <Card>
            <CardContent className="space-y-8">
              <div>
                <h2 className="mb-4">Add money</h2>
                <ActionForm
                  action={addMoney}
                  submitLabel={`Continue to ${BANK_NAME}`}
                >
                  <Field
                    label="Amount in rupees"
                    name="amount"
                    inputMode="decimal"
                    autoComplete="off"
                    hint="You approve the payment on the bank's site."
                  />
                </ActionForm>
              </div>
              <BankTransferList title="Recent deposits" transfers={deposits} />
            </CardContent>
          </Card>{" "}
        </section>
        <section>
          <Card>
            <CardContent className="space-y-8">
              <div>
                <h2 className="mb-4">Withdraw</h2>
                <WithdrawForm action={withdraw} available={available} />
              </div>
              <BankTransferList
                title="Recent withdrawals"
                transfers={withdrawals}
              />
            </CardContent>
          </Card>{" "}
        </section>
      </div>
    </>
  );
};
