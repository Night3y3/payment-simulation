import { formatPaise } from "@repo/shared/money";
import { Button } from "@repo/ui/components/button";
import { Notice } from "@repo/ui/notice";
import { useRealAction } from "@repo/ui/use-real-action";
import { useState } from "react";
import { useLoaderData, useRouteError } from "react-router-dom";
import { errorMessage, post } from "../api";

interface Payment {
  id: string;
  amount: number;
  status: "Pending" | "Approved" | "Declined" | "Expired";
  returnUrl: string;
  expiresAt: string;
}

type Decision = "approve" | "decline";

const timeFormat = new Intl.DateTimeFormat("en-IN", { timeStyle: "short" });

export const PaymentError = () => (
  <div className="mx-auto max-w-md space-y-6">
    <h1>We could not open this payment</h1>
    <Notice tone="negative">{errorMessage(useRouteError())}</Notice>
    <p>Go back to your wallet and start the deposit again.</p>
  </div>
);

export const PaymentPage = () => {
  const payment = useLoaderData<Payment>();
  const sendDecision = useRealAction((decision: Decision) =>
    post<{ returnUrl: string }>(`/payments/${payment.id}/${decision}`),
  );
  const [decisionError, setDecisionError] = useState<string>();
  const [pending, setPending] = useState(false);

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
          className="font-medium text-primary underline"
        >
          Return to PaySim Wallet
        </a>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md">
      <h1>Approve this payment?</h1>
      <dl className="my-6 divide-y divide-border/70 rounded-2xl border border-border/70 bg-card shadow-sm">
        <div className="flex justify-between gap-4 px-5 py-4">
          <dt className="text-muted-foreground">Pay to</dt>
          <dd className="font-medium">PaySim Wallet</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 px-5 py-4">
          <dt className="text-muted-foreground">Amount</dt>
          <dd className="text-2xl font-semibold tabular-nums">
            {formatPaise(payment.amount)}
          </dd>
        </div>
        <div className="flex justify-between gap-4 px-5 py-4">
          <dt className="text-muted-foreground">Approve before</dt>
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
          variant="outline"
          disabled={pending}
          onClick={() => decide("decline")}
        >
          Decline
        </Button>
      </div>
    </div>
  );
};
