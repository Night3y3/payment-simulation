import { formatPaise } from "@repo/shared/money";
import { Button } from "@repo/ui/button";
import { Notice } from "@repo/ui/notice";
import { useRealAction } from "@repo/ui/use-real-action";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { errorMessage, post } from "../api";
import { useResource } from "../use-resource";

interface Payment {
  id: string;
  amount: number;
  status: "Pending" | "Approved" | "Declined" | "Expired";
  returnUrl: string;
  expiresAt: string;
}

type Decision = "approve" | "decline";

const timeFormat = new Intl.DateTimeFormat("en-IN", { timeStyle: "short" });

export const PaymentPage = () => {
  const { id } = useParams();
  const { data: payment, error: loadError } = useResource<Payment>(
    `/payments/${id}`,
  );
  const sendDecision = useRealAction((decision: Decision) =>
    post<{ returnUrl: string }>(`/payments/${id}/${decision}`),
  );
  const [decisionError, setDecisionError] = useState<string>();
  const [pending, setPending] = useState(false);

  if (loadError) {
    return (
      <div className="mx-auto max-w-md space-y-6">
        <h1>We could not open this payment</h1>
        <Notice tone="negative">{loadError}</Notice>
        <p>Go back to your wallet and start the deposit again.</p>
      </div>
    );
  }
  if (!payment) return null;

  const decide = async (decision: Decision) => {
    setPending(true);
    setDecisionError(undefined);
    try {
      const result = await sendDecision(decision);
      if ("returnUrl" in result) {
        window.location.assign(result.returnUrl);
        return;
      }
      setDecisionError(result.error);
    } catch (failure) {
      setDecisionError(errorMessage(failure));
    }
    setPending(false);
  };

  if (payment.status !== "Pending") {
    return (
      <div className="mx-auto max-w-md space-y-6">
        <h1>This payment is {payment.status.toLowerCase()}</h1>
        <a
          href={payment.returnUrl}
          className="font-medium text-accent underline"
        >
          Return to PaySim Wallet
        </a>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md">
      <h1>Approve this payment?</h1>
      <dl className="my-6 divide-y divide-line border border-line bg-surface">
        <div className="flex justify-between gap-4 px-4 py-3">
          <dt className="text-muted">Pay to</dt>
          <dd className="font-medium">PaySim Wallet</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 px-4 py-3">
          <dt className="text-muted">Amount</dt>
          <dd className="text-2xl font-semibold tabular-nums">
            {formatPaise(payment.amount)}
          </dd>
        </div>
        <div className="flex justify-between gap-4 px-4 py-3">
          <dt className="text-muted">Approve before</dt>
          <dd className="font-medium">
            {timeFormat.format(new Date(payment.expiresAt))}
          </dd>
        </div>
      </dl>
      {decisionError && (
        <div className="mb-6">
          <Notice tone="negative">{decisionError}</Notice>
        </div>
      )}
      <div className="flex gap-3">
        <Button
          className="flex-1"
          disabled={pending}
          onClick={() => decide("approve")}
        >
          Approve
        </Button>
        <Button
          className="flex-1"
          variant="secondary"
          disabled={pending}
          onClick={() => decide("decline")}
        >
          Decline
        </Button>
      </div>
    </div>
  );
};
