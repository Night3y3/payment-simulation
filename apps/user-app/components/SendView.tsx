"use client";

import { usePracticeData } from "@repo/practice/practice";
import { formatPaise } from "@repo/shared/money";
import { ActionForm } from "@repo/ui/action-form";
import { Field } from "@repo/ui/field";
import { FormPage } from "@repo/ui/shell";
import { sendMoney } from "../lib/actions";

interface SendViewProps {
  userId: number;
  available: number;
}

export const SendView = ({ userId, available }: SendViewProps) => {
  const amount = usePracticeData("available", available, async (db) => {
    const { readBalance } = await import("@repo/wallet/reads");
    return (await readBalance(db, userId)).amount;
  });

  return (
    <FormPage title="Send money">
      <ActionForm action={sendMoney} submitLabel="Send money">
        <Field
          label="Phone number"
          name="toNumber"
          inputMode="numeric"
          pattern="\d{10}"
          title="10 digits"
          autoComplete="off"
        />
        <Field
          label="Amount in rupees"
          name="amount"
          inputMode="decimal"
          autoComplete="off"
          hint={`${formatPaise(amount)} available`}
        />
      </ActionForm>
    </FormPage>
  );
};
