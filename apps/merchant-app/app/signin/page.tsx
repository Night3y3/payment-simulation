import { SignInForm } from "@repo/auth/sign-in-form";
import { FormPage, Shell } from "@repo/ui/shell";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <Shell brand="PaySim Merchant">
      <FormPage title="Sign in to your business">
        <Suspense>
          <SignInForm
            identifier={{
              label: "Email",
              type: "email",
              autoComplete: "email",
            }}
          />
        </Suspense>
        <p className="mt-6 text-muted">
          New here?{" "}
          <Link href="/signup" className="font-medium text-accent underline">
            Register a business
          </Link>
        </p>
      </FormPage>
    </Shell>
  );
}
