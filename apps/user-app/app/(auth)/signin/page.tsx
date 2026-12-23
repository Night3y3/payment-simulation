import { SignInForm } from "@repo/auth/sign-in-form";
import { FormPage } from "@repo/ui/shell";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <FormPage title="Sign in to your wallet">
      <Suspense>
        <SignInForm
          identifier={{
            label: "Phone number",
            inputMode: "numeric",
            autoComplete: "tel-national",
          }}
        />
      </Suspense>
      <p className="mt-6 text-muted">
        New here?{" "}
        <Link href="/signup" className="font-medium text-accent underline">
          Create a wallet
        </Link>
      </p>
    </FormPage>
  );
}
