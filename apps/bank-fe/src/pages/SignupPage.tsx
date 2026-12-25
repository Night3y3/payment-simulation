import { Button } from "@repo/ui/button";
import { Field } from "@repo/ui/field";
import { Notice } from "@repo/ui/notice";
import { FormPage } from "@repo/ui/shell";
import { Link, useNavigate } from "react-router-dom";
import { post } from "../api";
import { useSubmit } from "../use-submit";

export const SignupPage = () => {
  const navigate = useNavigate();
  const { error, pending, onSubmit } = useSubmit(async (values) => {
    await post("/auth/signup", values);
    await navigate("/inbox");
  });

  return (
    <FormPage title="Open an account">
      <form onSubmit={onSubmit} className="space-y-5">
        <Field label="Full name" name="fullName" autoComplete="name" />
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          hint="Nothing is sent. The message appears in the simulated inbox."
        />
        <Field
          label="Phone number"
          name="phone"
          inputMode="numeric"
          pattern="\d{10}"
          title="10 digits"
          autoComplete="tel-national"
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
        {error && <Notice tone="negative">{error}</Notice>}
        <Button type="submit" disabled={pending} className="w-full">
          Open account
        </Button>
      </form>
      <p className="mt-6 text-muted">
        Already a customer?{" "}
        <Link to="/login" className="font-medium text-accent underline">
          Sign in
        </Link>
      </p>
    </FormPage>
  );
};
