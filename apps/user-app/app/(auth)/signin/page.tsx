import { SignInForm, type SignInParams } from "@repo/auth/sign-in-form";
import { FormPage } from "@repo/ui/shell";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<SignInParams>;
}) {
  return (
    <FormPage title="Sign in to your wallet">
      <SignInForm
        searchParams={await searchParams}
        identifier={{
          label: "Phone number",
          inputMode: "numeric",
          autoComplete: "tel-national",
        }}
      />

      <p className="mt-6 text-muted-foreground">
        New here?{" "}
        <Link href="/signup" className="font-medium text-primary underline">
          Create a wallet
        </Link>
      </p>
    </FormPage>
  );
}
