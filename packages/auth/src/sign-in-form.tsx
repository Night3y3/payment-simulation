"use client";

import { ActionForm } from "@repo/ui/action-form";
import { Field } from "@repo/ui/field";
import { Notice } from "@repo/ui/notice";
import { useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import type { InputHTMLAttributes } from "react";

interface SignInFormProps {
  identifier: { label: string } & InputHTMLAttributes<HTMLInputElement>;
}

const localPath = (target: string | null) => {
  if (!target) return "/";
  const { origin } = window.location;
  const url = new URL(target, origin);
  return url.origin === origin ? `${url.pathname}${url.search}` : "/";
};

export const SignInForm = ({ identifier }: SignInFormProps) => {
  const params = useSearchParams();

  return (
    <ActionForm
      submitLabel="Sign in"
      action={async (values) => {
        const result = await signIn("credentials", {
          ...values,
          redirect: false,
        });
        return result?.ok
          ? { redirectTo: localPath(params.get("callbackUrl")) }
          : { error: `${identifier.label} or password is incorrect` };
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
