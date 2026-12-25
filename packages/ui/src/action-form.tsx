"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "./components/button";
import { Spinner } from "./components/spinner";
import { Notice } from "./notice";
import { useIsHydrated } from "./use-is-hydrated";
import { useRealAction } from "./use-real-action";

export type FormValues = Record<string, FormDataEntryValue>;

export interface ActionResult {
  error?: string;
  success?: string;
  redirectTo?: string;
}

interface ActionFormProps {
  action: (values: FormValues) => Promise<ActionResult>;
  submitLabel: string;
  children?: ReactNode;
}

export const ActionForm = ({
  action,
  submitLabel,
  children,
}: ActionFormProps) => {
  const run = useRealAction(action);
  const [result, setResult] = useState<ActionResult>({});
  const [pending, setPending] = useState(false);
  // Before hydration the browser would submit by itself and put the values in the URL
  const isHydrated = useIsHydrated();

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    try {
      const outcome: ActionResult = await run(
        Object.fromEntries(new FormData(form)),
      );
      if (outcome.redirectTo) {
        window.location.assign(outcome.redirectTo);
        return;
      }
      if (outcome.success) form.reset();
      setResult(outcome);
    } catch {
      setResult({ error: "Something went wrong. Try again." });
    }
    setPending(false);
  };

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {children}
      {result.error && <Notice tone="negative">{result.error}</Notice>}
      {result.success && <Notice tone="positive">{result.success}</Notice>}
      <Button
        type="submit"
        disabled={!isHydrated || pending}
        className={`w-full ${isHydrated ? "" : "disabled:!opacity-100"}`}
      >
        {pending && <Spinner />}
        {submitLabel}
      </Button>
    </form>
  );
};
