import { ActionForm } from "@repo/ui/action-form";
import { Field } from "@repo/ui/field";
import { FormPage, Shell } from "@repo/ui/shell";
import type { Metadata } from "next";
import Link from "next/link";
import { signUp } from "../../lib/actions";

export const metadata: Metadata = { title: "Register a business" };

export default function SignUpPage() {
  return (
    <Shell brand="PaySim Merchant">
      <FormPage title="Register a business">
        <ActionForm action={signUp} submitLabel="Register business">
          <Field
            label="Business name"
            name="name"
            autoComplete="organization"
            hint="Customers see this when they pay."
          />
          <Field label="Email" name="email" type="email" autoComplete="email" />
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
          Already registered?{" "}
          <Link href="/signin" className="font-medium text-primary underline">
            Sign in
          </Link>
        </p>
      </FormPage>
    </Shell>
  );
}
