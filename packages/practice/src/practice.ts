import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Connection } from "./connect";
import type { Owner, Reader, RunResult, Snapshot } from "./types";

type State =
  | { status: "off"; notice?: string }
  | { status: "loading" }
  | {
      status: "ready";
      connection: Connection;
      owner: Owner;
      /** Goes up after every run, so pages know when to read again */
      version: number;
      hasChanges: boolean;
      /** The page could not read the copy, so it still shows what it had */
      isPageStale: boolean;
    };

const OFF: State = { status: "off" };
const listeners = new Set<() => void>();
let state: State = OFF;
// Goes up with every start and stop, so a fetch that was overtaken can tell
let attempt = 0;

const setState = (next: State) => {
  state = next;
  for (const listener of listeners) listener();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong";

const close = () => {
  attempt++;
  if (state.status === "ready") state.connection.close();
};

/** Replaces the practice copy, and every change in it, with a fresh copy of the real rows */
export const fetchRealData = async () => {
  close();
  const current = attempt;
  setState({ status: "loading" });
  try {
    const [response, { connect }] = await Promise.all([
      fetch("/api/practice", { cache: "no-store" }),
      import("./connect"),
    ]);
    if (current !== attempt) return;
    if (response.status === 401) {
      return setState({ status: "off", notice: "Sign in to practise." });
    }
    if (!response.ok) throw new Error("The app is not responding. Try again.");
    const snapshot: Snapshot = await response.json();
    const connection = await connect(snapshot);
    if (current !== attempt) return connection.close();
    setState({
      status: "ready",
      connection,
      owner: snapshot.owner,
      version: 0,
      hasChanges: false,
      isPageStale: false,
    });
  } catch (error) {
    if (current !== attempt) return;
    setState({ status: "off", notice: messageOf(error) });
  }
};

export const stopPractice = () => {
  close();
  setState(OFF);
};

/** Runs SQL on the practice copy only. Returns nothing if the copy is gone */
export const run = async (sql: string): Promise<RunResult | undefined> => {
  if (state.status !== "ready") return undefined;
  const { connection } = state;
  try {
    const result = await connection.run(sql);
    if (state.status === "ready" && state.connection === connection) {
      setState({
        ...state,
        version: state.version + 1,
        hasChanges: state.hasChanges || result.wasSaved,
        isPageStale: false,
      });
    }
    return result;
  } catch (error) {
    if (state.status === "ready" && state.connection === connection) {
      close();
      setState({
        status: "off",
        notice: `${messageOf(error)}. Your practice copy is gone. Fetch the real data to start again.`,
      });
    }
    return undefined;
  }
};

export const usePractice = () =>
  useSyncExternalStore(
    subscribe,
    () => state,
    () => OFF,
  );

const setPageStale = (db: Reader, isPageStale: boolean) => {
  if (state.status !== "ready" || state.connection.db !== db) return;
  if (state.isPageStale !== isPageStale) setState({ ...state, isPageStale });
};

/** Also while the copy is on its way, so nothing real happens by accident in between */
export const useIsPractising = () => usePractice().status !== "off";

/** Real data from the server, or the same query on the practice copy while practising */
export const usePracticeData = <T>(
  real: T,
  load: (db: Reader) => Promise<T>,
): T => {
  const practice = usePractice();
  const [copy, setCopy] = useState<{ db: Reader; data: T }>();
  const latestLoad = useRef(load);
  useEffect(() => {
    latestLoad.current = load;
  });
  const db = practice.status === "ready" ? practice.connection.db : undefined;
  const version = practice.status === "ready" ? practice.version : undefined;

  useEffect(() => {
    if (!db) return;
    let isCurrent = true;
    latestLoad.current(db).then(
      (data) => {
        if (!isCurrent) return;
        setCopy({ db, data });
        setPageStale(db, false);
      },
      () => isCurrent && setPageStale(db, true),
    );
    return () => {
      isCurrent = false;
    };
  }, [db, version]);

  return db && copy?.db === db ? copy.data : real;
};
