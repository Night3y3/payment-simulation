"use client";

import { stopPractice } from "@repo/practice/practice";
import { ActionForm } from "@repo/ui/action-form";
import { Field } from "@repo/ui/field";
import { localPath } from "@repo/ui/local-path";
import { Notice } from "@repo/ui/notice";
import { signIn } from "next-auth/react";
import { type InputHTMLAttributes, useEffect } from "react";
import { TOO_MANY_ATTEMPTS } from "./errors";

export interface SignInParams {
  callbackUrl?: string | string[];
  created?: string | string[];
}

interface SignInFormProps {
  identifier: { label: string } & InputHTMLAttributes<HTMLInputElement>;
  searchParams: SignInParams;
}

const errorMessages = (label: string): Record<string, string> => ({
  CredentialsSignin: `${label} or password is incorrect`,
  [TOO_MANY_ATTEMPTS]: "Too many attempts. Wait a minute and try again.",
});

export const SignInForm = ({
  identifier,
  searchParams: { callbackUrl, created },
}: SignInFormProps) => {
  // The copy belongs to whoever was signed in before
  useEffect(stopPractice, []);

  return (
    <ActionForm
      submitLabel="Sign in"
      action={async (values) => {
        const result = await signIn("credentials", {
          ...values,
          redirect: false,
        });
        if (result?.ok) {
          return { redirectTo: localPath([callbackUrl].flat()[0]) };
        }
        return {
          error:
            errorMessages(identifier.label)[result?.error ?? ""] ??
            "Something went wrong. Try again.",
        };
      }}
    >
      {created !== undefined && (
        <Notice tone="positive">Account created. Sign in to continue.</Notice>
      )}
      <Field name="identifier" {...identifier} />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
      />
    </ActionForm>
  );
};
