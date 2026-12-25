import { BANK_NAME } from "@repo/shared/bank-contract";
import { ActionForm } from "@repo/ui/action-form";
import { BankTransferList } from "@repo/ui/bank-transfer-list";
import { Field } from "@repo/ui/field";
import {
  getBalance,
  getRecentDeposits,
  getRecentWithdrawals,
} from "@repo/wallet";
import type { Metadata } from "next";
import { RefreshWhilePending } from "@repo/ui/refresh-while-pending";
import { WithdrawForm } from "@repo/ui/withdraw-form";
import { addMoney, withdraw } from "../../../lib/actions";
import { requireUser } from "../../../lib/auth";
import { recordPage } from "../../../lib/recorder";

export const metadata: Metadata = { title: "Bank transfers" };

export default recordPage("Bank transfers", async function TransferPage() {
  const user = await requireUser("/transfer");
  const [balance, deposits, withdrawals] = await Promise.all([
    getBalance(user.id),
    getRecentDeposits(user.id),
    getRecentWithdrawals(user.id),
  ]);
  const isPending = [...deposits, ...withdrawals].some(
    ({ status }) => status === "Processing",
  );

  return (
    <>
      {isPending && <RefreshWhilePending />}
      <h1 className="mb-8">Bank transfers</h1>
      <div className="grid gap-12 md:grid-cols-2">
        <section className="space-y-8">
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
        </section>
        <section className="space-y-8">
          <div>
            <h2 className="mb-4">Withdraw</h2>
            <WithdrawForm action={withdraw} available={balance.amount} />
          </div>
          <BankTransferList
            title="Recent withdrawals"
            transfers={withdrawals}
          />
        </section>
      </div>
    </>
  );
});
