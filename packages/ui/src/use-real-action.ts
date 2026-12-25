import { useIsPractising } from "@repo/practice/practice";

const PRACTICE_ERROR =
  "You are practising on a copy. Make this change with SQL, or stop practising to use the real app.";

/** Runs something that changes real data, unless the person is practising */
export const useRealAction = <Args extends unknown[], T>(
  action: (...args: Args) => Promise<T>,
) => {
  const isPractising = useIsPractising();
  return async (...args: Args): Promise<T | { error: string }> =>
    isPractising ? { error: PRACTICE_ERROR } : action(...args);
};
