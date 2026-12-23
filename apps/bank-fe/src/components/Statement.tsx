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

export const Statement = ({ entries }: { entries: StatementEntry[] }) => (
  <div className="overflow-x-auto border border-line bg-surface">
    <table className="w-full min-w-[40rem] border-collapse [&_td+td]:border-l [&_td]:border-line [&_th+th]:border-l [&_th]:border-line">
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
