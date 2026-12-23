import { formatPaise } from "@repo/shared/money";
import { Button } from "@repo/ui/button";
import { Notice } from "@repo/ui/notice";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { errorMessage, post } from "../api";
import { Statement, type StatementEntry } from "../components/Statement";
import { useResource } from "../use-resource";

interface Account {
  accountNumber: string;
  balance: number;
  customer: { fullName: string };
  entries: StatementEntry[];
}

export const AccountPage = () => {
  const { data: account, error } = useResource<Account>("/account");
  const [signOutError, setSignOutError] = useState<string>();
  const navigate = useNavigate();

  if (error) return <Notice tone="negative">{error}</Notice>;
  if (!account) return null;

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
