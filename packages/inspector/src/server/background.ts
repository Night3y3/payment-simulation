import { type AppName, record } from "./record";
import { readSession } from "./session";

interface BackgroundWork {
  app: AppName;
  session: string | null;
  name: string;
}

export const recordBackground = <T>(
  { session, ...details }: BackgroundWork,
  run: () => Promise<T>,
) =>
  record(
    { ...details, kind: "background", session: readSession(session) },
    run,
  );
