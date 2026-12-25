import { stopPractice } from "@repo/practice/practice";
import { Button } from "@repo/ui/components/button";
import { Spinner } from "@repo/ui/components/spinner";
import { Field } from "@repo/ui/field";
import { localPath } from "@repo/ui/local-path";
import { Notice } from "@repo/ui/notice";
import { FormPage } from "@repo/ui/shell";
import { useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { post } from "../api";
import { useSubmit } from "../use-submit";

export const LoginPage = () => {
  // The copy belongs to whoever was signed in before
  useEffect(stopPractice, []);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { error, pending, onSubmit } = useSubmit(async (values) => {
    await post("/auth/login", values);
    await navigate(localPath(params.get("from")), { replace: true });
  });

  return (
    <FormPage title="Sign in to Passbook Bank">
      <form onSubmit={onSubmit} className="space-y-5">
        {params.has("verified") && (
          <Notice tone="positive">Email verified. Your account is open.</Notice>
        )}
        <Field label="Email" name="email" type="email" autoComplete="email" />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
        />
        {error && <Notice tone="negative">{error}</Notice>}
        <Button type="submit" disabled={pending} className="w-full">
          {pending && <Spinner />}
          Sign in
        </Button>
      </form>
      <p className="mt-6 text-muted-foreground">
        No account yet?{" "}
        <Link to="/signup" className="font-medium text-primary underline">
          Open an account
        </Link>
      </p>
    </FormPage>
  );
};
