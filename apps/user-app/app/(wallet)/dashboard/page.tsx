import { getBalance, getStatement } from "@repo/wallet";
import type { Metadata } from "next";
import { DashboardView } from "../../../components/DashboardView";
import { RECENT_ENTRIES, toEntry } from "../../../components/EntryList";
import { requireUser } from "../../../lib/auth";
import { recordPage } from "../../../lib/recorder";

export const metadata: Metadata = { title: "Overview" };

export default recordPage("Overview", async function DashboardPage() {
  const user = await requireUser();
  const [balance, { entries }] = await Promise.all([
    getBalance(user.id),
    getStatement(user.id, { limit: RECENT_ENTRIES }),
  ]);

  return (
    <DashboardView real={{ user, balance, entries: entries.map(toEntry) }} />
  );
});
