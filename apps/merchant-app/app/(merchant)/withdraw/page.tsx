import { toBankTransfer } from "@repo/ui/bank-transfer-list";
import { getMerchantWithdrawals } from "@repo/wallet";
import type { Metadata } from "next";
import { WithdrawView } from "../../../components/WithdrawView";
import { requireMerchant } from "../../../lib/auth";
import { recordPage } from "../../../lib/recorder";

export const metadata: Metadata = { title: "Withdraw" };

export default recordPage("Withdraw", async function WithdrawPage() {
  const { id, balance, locked } = await requireMerchant();
  const withdrawals = await getMerchantWithdrawals(id);

  return (
    <WithdrawView
      real={{
        merchant: { id, balance, locked },
        withdrawals: withdrawals.map(toBankTransfer),
      }}
    />
  );
});
