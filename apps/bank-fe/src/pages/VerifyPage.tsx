import { Notice } from "@repo/ui/notice";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { errorMessage, post } from "../api";

export const VerifyPage = () => {
  const [params] = useSearchParams();
  const token = params.get("token");
  const navigate = useNavigate();
  const [error, setError] = useState<string>();

  useEffect(() => {
    post("/auth/verify", { token: token ?? "" })
      .then(() =>
        navigate("/login", { replace: true, state: { verified: true } }),
      )
      .catch((failure) => setError(errorMessage(failure)));
  }, [token, navigate]);

  return error ? (
    <Notice tone="negative">{error}</Notice>
  ) : (
    <p role="status">Verifying your email…</p>
  );
};
