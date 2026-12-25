"use client";

import { requireRow } from "@repo/db/require-row";
import { usePracticeData } from "@repo/practice/practice";
import { Balance } from "@repo/ui/balance";
import { buttonClass } from "@repo/ui/button";
import { RefreshWhilePending } from "@repo/ui/refresh-while-pending";
import Link from "next/link";
import { type Entry, EntryList, RECENT_ENTRIES } from "./EntryList";

interface Overview {
  user: { id: number; name: string | null; number: string };
  balance: { amount: number; locked: number };
  entries: Entry[];
}

export const DashboardView = ({ real }: { real: Overview }) => {
  const { user, balance, entries } = usePracticeData(
    "overview",
    real,
    async (db) => {
      const { readBalance, readStatement, selectUser } =
        await import("@repo/wallet/reads");
      const { id } = real.user;
      const [users, balance, { entries }] = await Promise.all([
        selectUser(db, id),
        readBalance(db, id),
        readStatement(db, id, { limit: RECENT_ENTRIES }),
      ]);
      return { user: requireRow(users), balance, entries };
    },
  );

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
};
