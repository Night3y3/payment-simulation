import type { LedgerEntry } from "@repo/db/schema";
import { formatDateTime } from "@repo/shared/date";
import { formatPaise } from "@repo/shared/money";

export const RECENT_ENTRIES = 6;

const LABELS: Record<LedgerEntry["type"], string> = {
  OpeningBalance: "Wallet opened",
  Deposit: "Added from bank",
  Withdrawal: "Withdrawn to bank",
  TransferIn: "Received",
  TransferOut: "Sent",
  MerchantPayment: "Paid",
};

export type Entry = Pick<
  LedgerEntry,
  "id" | "type" | "amount" | "description" | "createdAt"
>;

/** Keeps what the list shows, so nothing else is sent to the browser */
export const toEntry = ({
  id,
  type,
  amount,
  description,
  createdAt,
}: LedgerEntry): Entry => ({ id, type, amount, description, createdAt });

export const EntryList = ({ entries }: { entries: Entry[] }) => {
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
              {LABELS[type] ?? type} on {formatDateTime(createdAt)}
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
