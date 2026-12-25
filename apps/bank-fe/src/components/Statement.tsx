import type { Account } from "@repo/db/bank-reads";
import { formatDate } from "@repo/shared/date";
import { formatPaise } from "@repo/shared/money";
import { Card } from "@repo/ui/components/card";

const amountCell = "whitespace-nowrap px-5 py-3 text-right tabular-nums";

interface StatementProps {
  entries: Account["entries"];
}

const StatementList = ({ entries }: StatementProps) => (
  <Card className="sm:hidden">
    <ul className="divide-y divide-border/70">
      {entries.map(({ id, amount, balanceAfter, description, createdAt }) => (
        <li key={id} className="flex justify-between gap-4 px-5 py-3">
          <div>
            <p className="font-medium">{description}</p>
            <p className="text-sm text-muted-foreground">
              {formatDate(createdAt)}
            </p>
          </div>
          <div className="whitespace-nowrap text-right tabular-nums">
            <p
              className={`font-medium ${amount < 0 ? "text-destructive" : "text-positive"}`}
            >
              {amount > 0 && "+"}
              {formatPaise(amount)}
            </p>
            <p className="text-sm text-muted-foreground">
              Balance {formatPaise(balanceAfter)}
            </p>
          </div>
        </li>
      ))}
    </ul>
  </Card>
);

const StatementTable = ({ entries }: StatementProps) => (
  <Card className="hidden overflow-hidden sm:block">
    <table className="w-full">
      <thead className="bg-accent/50 text-left text-sm text-muted-foreground">
        <tr>
          <th className="px-5 py-3 font-semibold">Date</th>
          <th className="w-full px-5 py-3 font-semibold">Particulars</th>
          <th className="px-5 py-3 text-right font-semibold">Withdrawal</th>
          <th className="px-5 py-3 text-right font-semibold">Deposit</th>
          <th className="px-5 py-3 text-right font-semibold">Balance</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border/70">
        {entries.map(({ id, amount, balanceAfter, description, createdAt }) => (
          <tr key={id} className="transition-colors hover:bg-accent/30">
            <td className="whitespace-nowrap px-5 py-3">
              {formatDate(createdAt)}
            </td>
            <td className="px-5 py-3">{description}</td>
            <td className={`${amountCell} text-destructive`}>
              {amount < 0 && formatPaise(-amount)}
            </td>
            <td className={`${amountCell} text-positive`}>
              {amount > 0 && formatPaise(amount)}
            </td>
            <td className={`${amountCell} font-medium`}>
              {formatPaise(balanceAfter)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </Card>
);

export const Statement = (props: StatementProps) => (
  <>
    <StatementList {...props} />
    <StatementTable {...props} />
  </>
);
