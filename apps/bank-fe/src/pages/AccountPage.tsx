import type { Account } from "@repo/db/bank-reads";
import { requireRow } from "@repo/db/require-row";
import { usePracticeData } from "@repo/practice/practice";
import { formatPaise } from "@repo/shared/money";
import { Button } from "@repo/ui/components/button";
import { Card, CardContent } from "@repo/ui/components/card";
import { Notice } from "@repo/ui/notice";
import { useState } from "react";
import { useLoaderData, useNavigate } from "react-router-dom";
import { errorMessage, post } from "../api";
import { Statement } from "../components/Statement";

type Entry = Account["entries"][number];

interface AccountResponse extends Omit<Account, "entries"> {
  entries: (Omit<Entry, "createdAt"> & { createdAt: string })[];
}

const parseAccount = ({ entries, ...account }: AccountResponse): Account => ({
  ...account,
  entries: entries.map((entry) => ({
    ...entry,
    createdAt: new Date(entry.createdAt),
  })),
});

export const AccountPage = () => {
  const response = useLoaderData<AccountResponse>();
  const real = parseAccount(response);
  const account = usePracticeData("account", real, async (db) => {
    const { readAccount } = await import("@repo/db/bank-reads");
    return requireRow([await readAccount(db, real.customer.id)]);
  });
  const [signOutError, setSignOutError] = useState<string>();
  const navigate = useNavigate();

  const signOut = async () => {
    try {
      await post("/auth/logout");
      navigate("/login");
    } catch (failure) {
      setSignOutError(errorMessage(failure));
    }
  };

  return (
    <>
      {signOutError && <Notice tone="negative">{signOutError}</Notice>}
      <Card className="mb-10">
        <CardContent className="flex flex-wrap items-start justify-between gap-6">
          <div>
            <h1>{account.customer.fullName}</h1>
            <dl className="mt-4 flex flex-wrap gap-x-12 gap-y-4">
              <div>
                <dt className="text-muted-foreground">Balance</dt>
                <dd className="text-2xl font-semibold tabular-nums">
                  {formatPaise(account.balance)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Account number</dt>
                <dd className="text-2xl font-semibold tabular-nums">
                  {account.accountNumber}
                </dd>
              </div>
            </dl>
          </div>
          <Button variant="outline" onClick={signOut}>
            Sign out
          </Button>
        </CardContent>
      </Card>
      <h2 className="mb-3">Statement</h2>
      <Statement entries={account.entries} />
    </>
  );
};
