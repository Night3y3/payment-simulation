"use client";

import { stopPractice } from "@repo/practice/practice";
import { ActionForm } from "@repo/ui/action-form";
import { Field } from "@repo/ui/field";
import { Notice } from "@repo/ui/notice";
import { useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { type InputHTMLAttributes, useEffect } from "react";
import { TOO_MANY_ATTEMPTS } from "./errors";

interface SignInFormProps {
  identifier: { label: string } & InputHTMLAttributes<HTMLInputElement>;
}

const localPath = (target: string | null) => {
  if (!target) return "/";
  const { origin } = window.location;
  const url = new URL(target, origin);
  return url.origin === origin ? `${url.pathname}${url.search}` : "/";
};

const errorMessages = (label: string): Record<string, string> => ({
  CredentialsSignin: `${label} or password is incorrect`,
  [TOO_MANY_ATTEMPTS]: "Too many attempts. Wait a minute and try again.",
});

export const SignInForm = ({ identifier }: SignInFormProps) => {
  const params = useSearchParams();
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
          return { redirectTo: localPath(params.get("callbackUrl")) };
        }
        return {
          error:
            errorMessages(identifier.label)[result?.error ?? ""] ??
            "Something went wrong. Try again.",
        };
      }}
    >
      {params.has("created") && (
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
