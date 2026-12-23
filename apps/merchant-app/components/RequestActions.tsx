"use client";

import { Button } from "@repo/ui/button";
import { useState } from "react";
import { cancelRequest } from "../lib/actions";

interface RequestActionsProps {
  id: string;
  link: string;
}

export const RequestActions = ({ id, link }: RequestActionsProps) => {
  const [copied, setCopied] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(link);
    setCopied(true);
  };
  const cancel = async () => {
    setCancelling(true);
    await cancelRequest(id).finally(() => setCancelling(false));
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <a href={link} className="mr-auto font-medium text-accent underline">
        Payment page
      </a>
      <Button variant="secondary" onClick={copy}>
        {copied ? "Link copied" : "Copy link"}
      </Button>
      <Button variant="secondary" onClick={cancel} disabled={cancelling}>
        Cancel request
      </Button>
    </div>
  );
};
