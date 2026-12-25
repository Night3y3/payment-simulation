import { Balance } from "@repo/ui/balance";
import { buttonClass } from "@repo/ui/button";
import { getBalance, getStatement } from "@repo/wallet";
import type { Metadata } from "next";
import Link from "next/link";
import { EntryList } from "../../../components/EntryList";
import { RefreshWhilePending } from "@repo/ui/refresh-while-pending";
import { requireUser } from "../../../lib/auth";
import { recordPage } from "../../../lib/recorder";

export const metadata: Metadata = { title: "Overview" };

const RECENT_ENTRIES = 6;

export default recordPage("Overview", async function DashboardPage() {
  const user = await requireUser();
  const [balance, { entries }] = await Promise.all([
    getBalance(user.id),
    getStatement(user.id, { limit: RECENT_ENTRIES }),
  ]);

  return (
    <>
      {balance.locked > 0 && <RefreshWhilePending />}
      <h1 className="mb-6">{user.name ?? user.number}</h1>
      <Balance label="Available to spend" {...balance} />
      <div className="mb-12 flex flex-wrap gap-3">
        <Link href="/p2p" className={buttonClass()}>
          Send money
        </Link>
        <Link href="/transfer" className={buttonClass("secondary")}>
          Add or withdraw
        </Link>
      </div>
      <h2 className="mb-3">Recent activity</h2>
      <EntryList entries={entries} />
    </>
  );
});
