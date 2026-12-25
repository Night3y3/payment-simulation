import { useRealAction } from "@repo/ui/use-real-action";
import { useState, type FormEvent } from "react";
import { errorMessage } from "./api";

export const useSubmit = (
  submit: (values: Record<string, FormDataEntryValue>) => Promise<void>,
) => {
  const run = useRealAction(submit);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setPending(true);
    setError(undefined);
    try {
      const result = await run(values);
      setError(result?.error);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setPending(false);
    }
  };

  return { error, pending, onSubmit };
};
