import { formatDateTime } from "@repo/shared/date";
import { formatPaise } from "@repo/shared/money";
import { Badge, type BadgeVariant } from "./components/badge";

type TransferStatus = "Processing" | "Success" | "Failure";

export interface BankTransfer {
  id: number;
  amount: number;
  startTime: Date;
  status: TransferStatus;
  failureReason: string | null;
}

/** Keeps what the list shows, so nothing else is sent to the browser */
export const toBankTransfer = ({
  id,
  amount,
  startTime,
  status,
  failureReason,
}: BankTransfer): BankTransfer => ({
  id,
  amount,
  startTime,
  status,
  failureReason,
});

interface BankTransferListProps {
  title: string;
  transfers: BankTransfer[];
}

const STATUS: Record<TransferStatus, { label: string; variant: BadgeVariant }> =
  {
    Processing: { label: "In progress", variant: "secondary" },
    Success: { label: "Completed", variant: "positive" },
    Failure: { label: "Failed", variant: "destructive" },
  };

// Practising can add a status the app does not know
const describeStatus = (status: TransferStatus) =>
  STATUS[status] ?? { label: status, variant: "secondary" as const };

export const BankTransferList = ({
  title,
  transfers,
}: BankTransferListProps) => {
  if (!transfers.length) return null;
  return (
    <section>
      <h3 className="mb-2 font-semibold">{title}</h3>
      <ul className="divide-y divide-border/70">
        {transfers.map(({ id, amount, startTime, status, failureReason }) => {
          const { label, variant } = describeStatus(status);
          return (
            <li
              key={id}
              className="flex items-start justify-between gap-4 py-3"
            >
              <div>
                <p className="font-medium tabular-nums">
                  {formatPaise(amount)}
                </p>
                <p className="text-sm text-muted-foreground">
                  {formatDateTime(startTime)}
                </p>
              </div>
              <div className="text-right">
                <Badge variant={variant}>{label}</Badge>
                {failureReason && (
                  <p className="text-sm text-muted-foreground">
                    {failureReason}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
