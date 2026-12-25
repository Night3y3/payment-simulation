import { withoutValues } from "@repo/db/errors";
import { startTrace } from "@repo/trace";
import type { TraceKind } from "@repo/trace/types";
import { saveTrace } from "./store";

export type AppName = "wallet" | "merchant" | "bank" | "webhook";

interface Recording {
  app: AppName;
  session: string | undefined;
  parent?: string | null;
  kind: TraceKind;
  name: string;
}

const reportedError = (result: unknown) =>
  typeof result === "object" &&
  result !== null &&
  "error" in result &&
  typeof result.error === "string"
    ? result.error
    : undefined;

export const record = <T>(
  { session, name, parent = null, ...details }: Recording,
  run: () => Promise<T>,
) => {
  if (!session) return run();
  const startedAt = new Date();
  let result: T | undefined;
  return startTrace(
    session,
    name,
    async () => (result = await run()),
    (root) => {
      const error = root.error ?? reportedError(result);
      void saveTrace({
        ...details,
        session,
        parent,
        startedAt,
        root: error ? { ...root, error } : root,
      }).catch((error) => console.error(withoutValues(error)));
    },
  );
};
