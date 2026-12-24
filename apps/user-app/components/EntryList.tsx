import type { LedgerEntry } from "@repo/db/schema";
import { formatDateTime } from "@repo/shared/date";
import { formatPaise } from "@repo/shared/money";

const LABELS: Record<LedgerEntry["type"], string> = {
  OpeningBalance: "Wallet opened",
  Deposit: "Added from bank",
  Withdrawal: "Withdrawn to bank",
  TransferIn: "Received",
  TransferOut: "Sent",
  MerchantPayment: "Paid",
};

export const EntryList = ({ entries }: { entries: LedgerEntry[] }) => {
  if (!entries.length) {
    return (
      <p className="text-muted">
        Nothing yet. Add money from your bank to get started.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-line border-y border-line">
      {entries.map(({ id, type, amount, description, createdAt }) => (
        <li key={id} className="flex items-start justify-between gap-4 py-3">
          <div className="min-w-0">
            <p className="break-words font-medium">{description}</p>
            <p className="text-sm text-muted">
              {LABELS[type]} on {formatDateTime(createdAt)}
            </p>
          </div>
          <p
            className={`whitespace-nowrap font-medium tabular-nums ${amount > 0 ? "text-positive" : ""}`}
          >
            {amount > 0 && "+"}
            {formatPaise(amount)}
          </p>
        </li>
      ))}
    </ul>
  );
};
