import { formatPaise } from "@repo/shared/money";
import { ActionForm } from "@repo/ui/action-form";
import { Field } from "@repo/ui/field";
import { FormPage } from "@repo/ui/shell";
import { getBalance } from "@repo/wallet";
import type { Metadata } from "next";
import { sendMoney } from "../../../lib/actions";
import { requireUser } from "../../../lib/auth";
import { recordPage } from "../../../lib/recorder";

export const metadata: Metadata = { title: "Send money" };

export default recordPage("Send money", async function SendPage() {
  const user = await requireUser("/p2p");
  const { amount } = await getBalance(user.id);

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
});
