import { buttonClass } from "@repo/ui/button";
import { getStatement } from "@repo/wallet";
import type { Metadata } from "next";
import Link from "next/link";
import { EntryList } from "../../../components/EntryList";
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
    const { entries, nextCursor } = await getStatement(user.id, {
      before: Number.isSafeInteger(cursor) && cursor > 0 ? cursor : undefined,
    });

    return (
      <>
        <h1 className="mb-6">History</h1>
        <EntryList entries={entries} />
        {nextCursor && (
          <Link
            href={`/transactions?before=${nextCursor}`}
            className={`mt-6 ${buttonClass("secondary")}`}
          >
            Show older
          </Link>
        )}
      </>
    );
  },
);
