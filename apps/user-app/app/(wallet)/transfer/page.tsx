import { toBankTransfer } from "@repo/ui/bank-transfer-list";
import {
  getBalance,
  getRecentDeposits,
  getRecentWithdrawals,
} from "@repo/wallet";
import type { Metadata } from "next";
import { TransferView } from "../../../components/TransferView";
import { requireUser } from "../../../lib/auth";
import { recordPage } from "../../../lib/recorder";

export const metadata: Metadata = { title: "Bank transfers" };

export default recordPage("Bank transfers", async function TransferPage() {
  const user = await requireUser("/transfer");
  const [{ amount }, deposits, withdrawals] = await Promise.all([
    getBalance(user.id),
    getRecentDeposits(user.id),
    getRecentWithdrawals(user.id),
  ]);

  return (
    <TransferView
      userId={user.id}
      real={{
        available: amount,
        deposits: deposits.map(toBankTransfer),
        withdrawals: withdrawals.map(toBankTransfer),
      }}
    />
  );
});
