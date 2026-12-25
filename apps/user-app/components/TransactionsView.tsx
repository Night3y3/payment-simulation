"use client";

import { usePracticeData } from "@repo/practice/practice";
import { buttonVariants } from "@repo/ui/components/button";
import Link from "next/link";
import { type Entry, EntryList } from "./EntryList";

interface TransactionsViewProps {
  userId: number;
  before?: number;
  real: { entries: Entry[]; nextCursor?: number };
}

export const TransactionsView = ({
  userId,
  before,
  real,
}: TransactionsViewProps) => {
  const { entries, nextCursor } = usePracticeData(
    `history before ${before}`,
    real,
    async (db) => {
      const { readStatement } = await import("@repo/wallet/reads");
      return readStatement(db, userId, { before });
    },
  );

  return (
    <>
      <h1 className="mb-6">History</h1>
      <EntryList entries={entries} />
      {nextCursor && (
        <Link
          href={`/transactions?before=${nextCursor}`}
          className={`mt-6 ${buttonVariants({ variant: "outline" })}`}
        >
          Show older
        </Link>
      )}
    </>
  );
};
