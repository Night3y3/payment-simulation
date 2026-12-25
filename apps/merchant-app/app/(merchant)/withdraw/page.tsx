import { Balance } from "@repo/ui/balance";
import { BankTransferList } from "@repo/ui/bank-transfer-list";
import { RefreshWhilePending } from "@repo/ui/refresh-while-pending";
import { WithdrawForm } from "@repo/ui/withdraw-form";
import { getMerchantWithdrawals } from "@repo/wallet";
import type { Metadata } from "next";
import { withdraw } from "../../../lib/actions";
import { requireMerchant } from "../../../lib/auth";
import { recordPage } from "../../../lib/recorder";

export const metadata: Metadata = { title: "Withdraw" };

export default recordPage("Withdraw", async function WithdrawPage() {
  const merchant = await requireMerchant();
  const withdrawals = await getMerchantWithdrawals(merchant.id);

  return (
    <>
      {merchant.locked > 0 && <RefreshWhilePending />}
      <h1 className="mb-6">Withdraw to your bank</h1>
      <Balance
        label="Available to withdraw"
        amount={merchant.balance}
        locked={merchant.locked}
      />
      <div className="grid gap-12 md:grid-cols-2">
        <WithdrawForm action={withdraw} available={merchant.balance} />
        <BankTransferList title="Recent withdrawals" transfers={withdrawals} />
      </div>
    </>
  );
});
