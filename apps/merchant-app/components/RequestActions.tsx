"use client";

import { Button } from "@repo/ui/components/button";
import { Notice } from "@repo/ui/notice";
import { useRealAction } from "@repo/ui/use-real-action";
import { useState } from "react";
import { cancelRequest } from "../lib/actions";

interface RequestActionsProps {
  id: string;
  link: string;
}

export const RequestActions = ({ id, link }: RequestActionsProps) => {
  const cancelReal = useRealAction(cancelRequest);
  const [copied, setCopied] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string>();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setError(undefined);
    } catch {
      setError("Your browser blocked copying. Open the payment page instead.");
    }
  };
  const cancel = async () => {
    setCancelling(true);
    try {
      const result = await cancelReal(id);
      setError("error" in result ? result.error : undefined);
    } catch {
      setError("Something went wrong. Try again.");
    }
    setCancelling(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <a href={link} className="mr-auto font-medium text-primary underline">
          Payment page
        </a>
        <Button variant="outline" onClick={copy}>
          {copied ? "Link copied" : "Copy link"}
        </Button>
        <Button variant="outline" onClick={cancel} disabled={cancelling}>
          Cancel request
        </Button>
      </div>
      {error && <Notice tone="negative">{error}</Notice>}
    </div>
  );
};
