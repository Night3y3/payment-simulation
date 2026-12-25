import { ActionForm } from "@repo/ui/action-form";
import { Field } from "@repo/ui/field";
import { FormPage } from "@repo/ui/shell";
import type { Metadata } from "next";
import Link from "next/link";
import { signUp } from "../../../lib/actions";

export const metadata: Metadata = { title: "Create a wallet" };

export default function SignUpPage() {
  return (
    <FormPage title="Create a wallet">
      <ActionForm action={signUp} submitLabel="Create wallet">
        <Field label="Name" name="name" autoComplete="name" />
        <Field
          label="Phone number"
          name="number"
          inputMode="numeric"
          pattern="\d{10}"
          title="10 digits"
          autoComplete="tel-national"
          hint="Others use this number to send you money."
        />
        <Field
          label="Password"
          name="password"
          type="password"
          minLength={8}
          maxLength={72}
          autoComplete="new-password"
          hint="At least 8 characters. Do not reuse a real password."
        />
      </ActionForm>
      <p className="mt-6 text-muted-foreground">
        Already have a wallet?{" "}
        <Link href="/signin" className="font-medium text-primary underline">
          Sign in
        </Link>
      </p>
    </FormPage>
  );
}
