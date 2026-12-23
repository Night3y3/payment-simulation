import { SignOutButton } from "@repo/auth/sign-out-button";
import type { PaymentRequestStatus } from "@repo/db/types";
import { formatPaise } from "@repo/shared/money";
import { ActionForm } from "@repo/ui/action-form";
import { Field } from "@repo/ui/field";
import { RefreshWhilePending } from "@repo/ui/refresh-while-pending";
import { Shell } from "@repo/ui/shell";
import { getPaymentRequests } from "@repo/wallet";
import { RequestActions } from "../components/RequestActions";
import { requestPayment } from "../lib/actions";
import { requireMerchant } from "../lib/auth";

const STATUS: Record<
  PaymentRequestStatus,
  { label: string; className: string }
> = {
  Open: { label: "Waiting for payment", className: "text-muted" },
  Paid: { label: "Paid", className: "text-positive" },
  Cancelled: { label: "Cancelled", className: "text-negative" },
};

export default async function PaymentsPage() {
  const merchant = await requireMerchant();
  const requests = await getPaymentRequests(merchant.id);
  const isWaiting = requests.some(({ status }) => status === "Open");

  return (
    <Shell brand="PaySim Merchant" account={<SignOutButton />}>
      {isWaiting && <RefreshWhilePending />}
      <h1>{merchant.name ?? merchant.email}</h1>
      <div className="mt-8 grid gap-12 md:grid-cols-[18rem_1fr]">
        <div>
          <p className="text-muted">Received so far</p>
          <p className="mb-10 text-4xl font-semibold tabular-nums tracking-tight">
            {formatPaise(merchant.balance)}
          </p>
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
              {requests.map(({ id, amount, description, status }) => (
                <li key={id} className="space-y-3 py-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="break-words font-medium">{description}</p>
                      <p className={STATUS[status].className}>
                        {STATUS[status].label}
                      </p>
                    </div>
                    <p className="whitespace-nowrap text-xl font-semibold tabular-nums">
                      {formatPaise(amount)}
                    </p>
                  </div>
                  {status === "Open" && (
                    <RequestActions
                      id={id}
                      link={`${process.env.USER_APP_URL}/pay/${id}`}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Shell>
  );
}
