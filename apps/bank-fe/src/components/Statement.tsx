import { formatPaise } from "@repo/shared/money";

export interface StatementEntry {
  id: number;
  amount: number;
  balanceAfter: number;
  description: string;
  createdAt: string;
}

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const amountCell = "whitespace-nowrap px-3 py-2.5 text-right tabular-nums";

interface StatementProps {
  entries: StatementEntry[];
}

const StatementList = ({ entries }: StatementProps) => (
  <ul className="divide-y divide-line border border-line bg-surface sm:hidden">
    {entries.map(({ id, amount, balanceAfter, description, createdAt }) => (
      <li key={id} className="flex justify-between gap-4 px-3 py-2.5">
        <div>
          <p className="font-medium">{description}</p>
          <p className="text-sm text-muted">
            {dateFormat.format(new Date(createdAt))}
          </p>
        </div>
        <div className="whitespace-nowrap text-right tabular-nums">
          <p
            className={`font-medium ${amount < 0 ? "text-negative" : "text-positive"}`}
          >
            {amount > 0 && "+"}
            {formatPaise(amount)}
          </p>
          <p className="text-sm text-muted">
            Balance {formatPaise(balanceAfter)}
          </p>
        </div>
      </li>
    ))}
  </ul>
);

const StatementTable = ({ entries }: StatementProps) => (
  <div className="hidden border border-line bg-surface sm:block">
    <table className="w-full border-collapse [&_td+td]:border-l [&_td]:border-line [&_th+th]:border-l [&_th]:border-line">
      <thead className="border-b-2 border-accent text-left text-accent">
        <tr>
          <th className="px-3 py-2.5 font-semibold">Date</th>
          <th className="w-full px-3 py-2.5 font-semibold">Particulars</th>
          <th className="px-3 py-2.5 text-right font-semibold">Withdrawal</th>
          <th className="px-3 py-2.5 text-right font-semibold">Deposit</th>
          <th className="px-3 py-2.5 text-right font-semibold">Balance</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {entries.map(({ id, amount, balanceAfter, description, createdAt }) => (
          <tr key={id}>
            <td className="whitespace-nowrap px-3 py-2.5">
              {dateFormat.format(new Date(createdAt))}
            </td>
            <td className="px-3 py-2.5">{description}</td>
            <td className={`${amountCell} text-negative`}>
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
  </div>
);

export const Statement = (props: StatementProps) => (
  <>
    <StatementList {...props} />
    <StatementTable {...props} />
  </>
);
