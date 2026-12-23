"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "./button";
import { Notice } from "./notice";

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
  const [result, setResult] = useState<ActionResult>({});
  const [pending, setPending] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setResult({});
    try {
      const outcome = await action(Object.fromEntries(new FormData(form)));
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
      <Button type="submit" disabled={pending} className="w-full">
        {submitLabel}
      </Button>
    </form>
  );
};
