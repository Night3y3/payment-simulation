"use client";

import { requireRow } from "@repo/db/require-row";
import { usePracticeData } from "@repo/practice/practice";
import { Balance } from "@repo/ui/balance";
import {
  type BankTransfer,
  BankTransferList,
} from "@repo/ui/bank-transfer-list";
import { Card, CardContent } from "@repo/ui/components/card";
import { RefreshWhilePending } from "@repo/ui/refresh-while-pending";
import { WithdrawForm } from "@repo/ui/withdraw-form";
import { withdraw } from "../lib/actions";

interface Withdrawals {
  merchant: { id: number; balance: number; locked: number };
  withdrawals: BankTransfer[];
}

export const WithdrawView = ({ real }: { real: Withdrawals }) => {
  const { merchant, withdrawals } = usePracticeData(
    "withdrawals",
    real,
    async (db) => {
      const { selectMerchant, selectMerchantWithdrawals } =
        await import("@repo/wallet/reads");
      const { id } = real.merchant;
      const [merchants, withdrawals] = await Promise.all([
        selectMerchant(db, id),
        selectMerchantWithdrawals(db, id),
      ]);
      return { merchant: requireRow(merchants), withdrawals };
    },
  );

  return (
    <>
      {merchant.locked > 0 && <RefreshWhilePending />}
      <h1 className="mb-6">Withdraw to your bank</h1>
      <div className="grid items-start gap-6 md:grid-cols-2">
        <Card>
          <CardContent className="space-y-8">
            <Balance
              label="Available to withdraw"
              amount={merchant.balance}
              locked={merchant.locked}
            />
            <WithdrawForm action={withdraw} available={merchant.balance} />
          </CardContent>
        </Card>
        {withdrawals.length > 0 && (
          <Card>
            <CardContent>
              <BankTransferList
                title="Recent withdrawals"
                transfers={withdrawals}
              />
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
};
