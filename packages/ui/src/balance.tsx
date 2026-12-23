import { formatPaise } from "@repo/shared/money";

interface BalanceProps {
  label: string;
  amount: number;
  locked: number;
}

export const Balance = ({ label, amount, locked }: BalanceProps) => {
  const total = amount + locked;
  return (
    <section aria-label="Balance" className="mb-10">
      <p className="text-muted">{label}</p>
      <p className="text-5xl font-semibold tabular-nums tracking-tight">
        {formatPaise(amount)}
      </p>
      {locked > 0 && (
        <div className="mt-5 max-w-md">
          <div className="flex h-2 gap-0.5" aria-hidden="true">
            <div
              className="bg-accent"
              style={{ width: `${(amount / total) * 100}%` }}
            />
            <div className="flex-1 bg-muted/40" />
          </div>
          <p className="mt-2 text-muted">
            {formatPaise(locked)} held for withdrawals in progress
          </p>
        </div>
      )}
    </section>
  );
};
