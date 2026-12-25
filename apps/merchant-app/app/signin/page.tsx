import { SignInForm, type SignInParams } from "@repo/auth/sign-in-form";
import { FormPage, Shell } from "@repo/ui/shell";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<SignInParams>;
}) {
  return (
    <Shell brand="PaySim Merchant">
      <FormPage title="Sign in to your business">
        <SignInForm
          searchParams={await searchParams}
          identifier={{
            label: "Email",
            type: "email",
            autoComplete: "email",
          }}
        />

        <p className="mt-6 text-muted-foreground">
          New here?{" "}
          <Link href="/signup" className="font-medium text-primary underline">
            Register a business
          </Link>
        </p>
      </FormPage>
    </Shell>
  );
}
