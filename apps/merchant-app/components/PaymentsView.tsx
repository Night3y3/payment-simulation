"use client";

import type { PaymentRequest } from "@repo/db/schema";
import { requireRow } from "@repo/db/require-row";
import { usePracticeData } from "@repo/practice/practice";
import { formatPaise } from "@repo/shared/money";
import { ActionForm } from "@repo/ui/action-form";
import { Balance } from "@repo/ui/balance";
import { Badge, type BadgeVariant } from "@repo/ui/components/badge";
import { Card, CardContent } from "@repo/ui/components/card";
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
  { label: string; variant: BadgeVariant }
> = {
  Open: { label: "Waiting for payment", variant: "secondary" },
  Paid: { label: "Paid", variant: "positive" },
  Cancelled: { label: "Cancelled", variant: "destructive" },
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
      <div className="mt-8 grid items-start gap-6 md:grid-cols-[20rem_1fr]">
        <Card>
          <CardContent className="space-y-8">
            <Balance
              label="Available to withdraw"
              amount={merchant.balance}
              locked={merchant.locked}
            />
            <div>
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
          </CardContent>
        </Card>
        <section>
          <h2 className="mb-3">Requests</h2>
          {requests.length === 0 ? (
            <p className="text-muted-foreground">
              No requests yet. Create one and share its link with a customer.
            </p>
          ) : (
            <Card>
              <ul className="divide-y divide-border/70 px-5 sm:px-6">
                {requests.map(({ id, amount, description, status }) => {
                  const { label, variant } = STATUS[status] ?? {
                    label: status,
                    variant: "secondary" as const,
                  };
                  return (
                    <li key={id} className="space-y-3 py-5">
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <p className="break-words font-medium">
                            {description}
                          </p>
                          <Badge variant={variant} className="mt-1">
                            {label}
                          </Badge>
                        </div>
                        <p className="whitespace-nowrap text-xl font-semibold tabular-nums">
                          {formatPaise(amount)}
                        </p>
                      </div>
                      {status === "Open" && (
                        <RequestActions
                          id={id}
                          link={`${walletUrl}/pay/${id}`}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
        </section>
      </div>
    </>
  );
};
