import type { LedgerEntry } from "@repo/db/schema";
import { formatDateTime } from "@repo/shared/date";
import { formatPaise } from "@repo/shared/money";
import { Card } from "@repo/ui/components/card";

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
      <p className="text-muted-foreground">
        Nothing yet. Add money from your bank to get started.
      </p>
    );
  }
  return (
    <Card>
      {" "}
      <ul className="divide-y divide-border/70 px-5 py-1 sm:px-6">
        {entries.map(({ id, type, amount, description, createdAt }) => (
          <li key={id} className="flex items-start justify-between gap-4 py-3">
            <div className="min-w-0">
              <p className="break-words font-medium">{description}</p>
              <p className="text-sm text-muted-foreground">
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
    </Card>
  );
};
