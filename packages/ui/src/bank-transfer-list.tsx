import { formatDateTime } from "@repo/shared/date";
import { formatPaise } from "@repo/shared/money";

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

const STATUS: Record<TransferStatus, { label: string; className: string }> = {
  Processing: { label: "In progress", className: "text-muted" },
  Success: { label: "Completed", className: "text-positive" },
  Failure: { label: "Failed", className: "text-negative" },
};

// Practising can add a status the app does not know
const describeStatus = (status: TransferStatus) =>
  STATUS[status] ?? { label: status, className: "text-muted" };

export const BankTransferList = ({
  title,
  transfers,
}: BankTransferListProps) => {
  if (!transfers.length) return null;
  return (
    <section>
      <h3 className="mb-2 font-semibold">{title}</h3>
      <ul className="divide-y divide-line border-y border-line">
        {transfers.map(({ id, amount, startTime, status, failureReason }) => {
          const { label, className } = describeStatus(status);
          return (
            <li
              key={id}
              className="flex items-start justify-between gap-4 py-3"
            >
              <div>
                <p className="font-medium tabular-nums">
                  {formatPaise(amount)}
                </p>
                <p className="text-sm text-muted">
                  {formatDateTime(startTime)}
                </p>
              </div>
              <div className="text-right">
                <p className={`font-medium ${className}`}>{label}</p>
                {failureReason && (
                  <p className="text-sm text-muted">{failureReason}</p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
