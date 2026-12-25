"use client";

import type { PaymentRequest } from "@repo/db/schema";
import { requireRow } from "@repo/db/require-row";
import { usePracticeData } from "@repo/practice/practice";
import { formatPaise } from "@repo/shared/money";
import { ActionForm } from "@repo/ui/action-form";
import { Balance } from "@repo/ui/balance";
import { Field } from "@repo/ui/field";
import { RefreshWhilePending } from "@repo/ui/refresh-while-pending";
import { requestPayment } from "../lib/actions";
import { RequestActions } from "./RequestActions";

interface Payments {
  merchant: {
    id: number;
    name: string | null;
    email: string;
    balance: number;
    locked: number;
  };
  requests: Pick<PaymentRequest, "id" | "amount" | "description" | "status">[];
}

interface PaymentsViewProps {
  real: Payments;
  walletUrl: string | undefined;
}

// Practising can add a status that is not listed here
const STATUS: Record<
  PaymentRequest["status"],
  { label: string; className: string }
> = {
  Open: { label: "Waiting for payment", className: "text-muted" },
  Paid: { label: "Paid", className: "text-positive" },
  Cancelled: { label: "Cancelled", className: "text-negative" },
};

export const PaymentsView = ({ real, walletUrl }: PaymentsViewProps) => {
  const { merchant, requests } = usePracticeData(
    "payments",
    real,
    async (db) => {
      const { selectMerchant, selectPaymentRequests } =
        await import("@repo/wallet/reads");
      const { id } = real.merchant;
      const [merchants, requests] = await Promise.all([
        selectMerchant(db, id),
        selectPaymentRequests(db, id),
      ]);
      return { merchant: requireRow(merchants), requests };
    },
  );
  const isWaiting = requests.some(({ status }) => status === "Open");

  return (
    <>
      {isWaiting && <RefreshWhilePending />}
      <h1>{merchant.name ?? merchant.email}</h1>
      <div className="mt-8 grid gap-12 md:grid-cols-[18rem_1fr]">
        <div>
          <Balance
            label="Available to withdraw"
            amount={merchant.balance}
            locked={merchant.locked}
          />
          <h2 className="mb-4">Request a payment</h2>
          <ActionForm action={requestPayment} submitLabel="Create request">
            <Field
              label="Amount in rupees"
              name="amount"
              inputMode="decimal"
              autoComplete="off"
            />
            <Field
              label="What is it for?"
              name="description"
              maxLength={80}
              autoComplete="off"
              hint="Your customer sees this."
            />
          </ActionForm>
        </div>
        <section>
          <h2 className="mb-3">Requests</h2>
          {requests.length === 0 ? (
            <p className="text-muted">
              No requests yet. Create one and share its link with a customer.
            </p>
          ) : (
            <ul className="divide-y divide-line border-y border-line">
              {requests.map(({ id, amount, description, status }) => {
                const { label, className } = STATUS[status] ?? {
                  label: status,
                  className: "text-muted",
                };
                return (
                  <li key={id} className="space-y-3 py-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="break-words font-medium">{description}</p>
                        <p className={className}>{label}</p>
                      </div>
                      <p className="whitespace-nowrap text-xl font-semibold tabular-nums">
                        {formatPaise(amount)}
                      </p>
                    </div>
                    {status === "Open" && (
                      <RequestActions id={id} link={`${walletUrl}/pay/${id}`} />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );
};
