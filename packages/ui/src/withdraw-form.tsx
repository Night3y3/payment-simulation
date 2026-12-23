import { BANK_NAME } from "@repo/shared/bank-contract";
import { formatPaise } from "@repo/shared/money";
import { ActionForm, type ActionResult, type FormValues } from "./action-form";
import { Field } from "./field";

interface WithdrawFormProps {
  action: (values: FormValues) => Promise<ActionResult>;
  available: number;
}

export const WithdrawForm = ({ action, available }: WithdrawFormProps) => (
  <ActionForm action={action} submitLabel="Withdraw to bank">
    <Field
      label="Amount in rupees"
      name="amount"
      inputMode="decimal"
      autoComplete="off"
      hint={`${formatPaise(available)} available`}
    />
    <Field
      label="Bank account number"
      name="accountNumber"
      inputMode="numeric"
      pattern="\d{12}"
      title="12 digits"
      autoComplete="off"
      hint={`Shown on your account page at ${BANK_NAME}.`}
    />
  </ActionForm>
);
