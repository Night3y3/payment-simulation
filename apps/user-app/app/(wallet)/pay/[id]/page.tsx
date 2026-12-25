import { formatPaise } from "@repo/shared/money";
import { ActionForm } from "@repo/ui/action-form";
import { Notice } from "@repo/ui/notice";
import { getBalance, getPaymentRequest } from "@repo/wallet";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { payRequest } from "../../../../lib/actions";
import { requireUser } from "../../../../lib/auth";
import { recordPage } from "../../../../lib/recorder";

export const metadata: Metadata = { title: "Pay a merchant" };

const ROW = "flex items-baseline justify-between gap-4 px-5 py-4";

export default recordPage(
  "Pay a merchant",
  async function PayPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const user = await requireUser(`/pay/${id}`);
    if (!z.uuid().safeParse(id).success) notFound();
    const [request, balance] = await Promise.all([
      getPaymentRequest(id),
      getBalance(user.id),
    ]);
    if (!request) notFound();
    const { merchant, description, amount, status, payerId } = request;

    return (
      <div className="mx-auto max-w-md">
        <h1 className="mb-6">Pay {merchant.name ?? merchant.email}</h1>
        <dl className="mb-6 divide-y divide-border/70 rounded-2xl border border-border/70 bg-card shadow-sm">
          <div className={ROW}>
            <dt className="text-muted-foreground">For</dt>
            <dd className="break-words text-right font-medium">
              {description}
            </dd>
          </div>
          <div className={ROW}>
            <dt className="text-muted-foreground">Amount</dt>
            <dd className="text-2xl font-semibold tabular-nums">
              {formatPaise(amount)}
            </dd>
          </div>
          <div className={ROW}>
            <dt className="text-muted-foreground">Available in your wallet</dt>
            <dd className="font-medium tabular-nums">
              {formatPaise(balance.amount)}
            </dd>
          </div>
        </dl>
        {status === "Open" && (
          <ActionForm
            action={payRequest.bind(null, id)}
            submitLabel={`Pay ${formatPaise(amount)}`}
          />
        )}
        {status === "Paid" && payerId === user.id && (
          <Notice tone="positive">Paid. The merchant has your money.</Notice>
        )}
        {status === "Paid" && payerId !== user.id && (
          <Notice tone="negative">
            Someone else already paid this request.
          </Notice>
        )}
        {status === "Cancelled" && (
          <Notice tone="negative">The merchant cancelled this request.</Notice>
        )}
      </div>
    );
  },
);
