import type { Account } from "@repo/db/bank-reads";
import { requireRow } from "@repo/db/require-row";
import { usePracticeData } from "@repo/practice/practice";
import { formatPaise } from "@repo/shared/money";
import { Button } from "@repo/ui/button";
import { Notice } from "@repo/ui/notice";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { errorMessage, post } from "../api";
import { Statement } from "../components/Statement";
import { useResource } from "../use-resource";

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
  const { data, error } = useResource<AccountResponse>("/account");

  if (error) return <Notice tone="negative">{error}</Notice>;
  return data ? <AccountView real={parseAccount(data)} /> : null;
};

const AccountView = ({ real }: { real: Account }) => {
  const account = usePracticeData(real, async (db) => {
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
      <div className="mb-10 flex flex-wrap items-start justify-between gap-6">
        <div>
          <h1>{account.customer.fullName}</h1>
          <dl className="mt-4 flex flex-wrap gap-x-12 gap-y-4">
            <div>
              <dt className="text-muted">Balance</dt>
              <dd className="text-2xl font-semibold tabular-nums">
                {formatPaise(account.balance)}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Account number</dt>
              <dd className="text-2xl font-semibold tabular-nums">
                {account.accountNumber}
              </dd>
            </div>
          </dl>
        </div>
        <Button variant="secondary" onClick={signOut}>
          Sign out
        </Button>
      </div>
      <h2 className="mb-3">Statement</h2>
      <Statement entries={account.entries} />
    </>
  );
};
