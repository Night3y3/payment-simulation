import { getStatement } from "@repo/wallet";
import type { Metadata } from "next";
import { toEntry } from "../../../components/EntryList";
import { TransactionsView } from "../../../components/TransactionsView";
import { requireUser } from "../../../lib/auth";
import { recordPage } from "../../../lib/recorder";

export const metadata: Metadata = { title: "History" };

interface TransactionsPageProps {
  searchParams: Promise<{ before?: string | string[] }>;
}

export default recordPage(
  "History",
  async function TransactionsPage({ searchParams }: TransactionsPageProps) {
    const user = await requireUser("/transactions");
    const cursor = Number((await searchParams).before);
    const before =
      Number.isSafeInteger(cursor) && cursor > 0 ? cursor : undefined;
    const { entries, nextCursor } = await getStatement(user.id, { before });

    // Next.js keeps the view when only the query changes, so the key makes it read the new page
    return (
      <TransactionsView
        key={before}
        userId={user.id}
        before={before}
        real={{ entries: entries.map(toEntry), nextCursor }}
      />
    );
  },
);
