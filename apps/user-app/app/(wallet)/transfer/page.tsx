import { formatPaise } from "@repo/shared/money";
import { ActionForm } from "@repo/ui/action-form";
import { Field } from "@repo/ui/field";
import {
  getBalance,
  getRecentDeposits,
  getRecentWithdrawals,
} from "@repo/wallet";
import type { Metadata } from "next";
import { BankTransferList } from "../../../components/BankTransferList";
import { RefreshWhilePending } from "@repo/ui/refresh-while-pending";
import { addMoney, withdraw } from "../../../lib/actions";
import { requireUser } from "../../../lib/auth";
import { BANK_NAME } from "../../../lib/bank";

export const metadata: Metadata = { title: "Bank transfers" };

export default async function TransferPage() {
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
            <ActionForm action={withdraw} submitLabel="Withdraw to bank">
              <Field
                label="Amount in rupees"
                name="amount"
                inputMode="decimal"
                autoComplete="off"
                hint={`${formatPaise(balance.amount)} available`}
              />
              <Field
                label="Bank account number"
                name="accountNumber"
                inputMode="numeric"
                pattern="\d{12}"
                title="12 digits"
                autoComplete="off"
                hint={`Shown on your account page at ${BANK_NAME}.`}
              />
            </ActionForm>
          </div>
          <BankTransferList
            title="Recent withdrawals"
            transfers={withdrawals}
          />
        </section>
      </div>
    </>
  );
}
