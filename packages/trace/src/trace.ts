import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { describeParams } from "./sql";
import type { CallSpan, QuerySpan, Span } from "./types";

export const TRACE_HEADER = "x-paysim-trace";

interface Context {
  session: string;
  origin: number;
  parent: CallSpan;
}

const globalForTrace = globalThis as typeof globalThis & {
  trace?: AsyncLocalStorage<Context>;
};

// The dev server loads this module more than once, and the copies have to share a trace
const context = (globalForTrace.trace ??= new AsyncLocalStorage<Context>());

const toTenths = (ms: number) => Math.round(ms * 10) / 10;

const since = (origin: number) => toTenths(performance.now() - origin);

// Next.js throws to redirect, which is not a failure
const isRedirect = (error: unknown) =>
  error instanceof Error &&
  "digest" in error &&
  String(error.digest).startsWith("NEXT_");

// Drizzle puts the query and its values in the message, so use the reason underneath
const describeError = (error: unknown) => {
  if (!(error instanceof Error)) return "Unknown error";
  return error.cause instanceof Error ? error.cause.message : error.message;
};

const measure = async <T>(
  span: Span,
  origin: number,
  run: () => Promise<T>,
) => {
  try {
    return await run();
  } catch (error) {
    if (!isRedirect(error)) span.error = describeError(error);
    throw error;
  } finally {
    span.durationMs = toTenths(since(origin) - span.startMs);
  }
};

const createCall = (name: string, about?: string, startMs = 0): CallSpan => ({
  kind: "call",
  name,
  about,
  startMs,
  durationMs: 0,
  children: [],
});

export const isTracing = () => context.getStore() !== undefined;

export const currentSession = () => context.getStore()?.session;

/** Lets another service continue the current trace */
export const traceHeaders = (): Record<string, string> => {
  const current = context.getStore();
  if (!current) return {};
  current.parent.id ??= randomUUID();
  return { [TRACE_HEADER]: `${current.session}/${current.parent.id}` };
};

/** Runs work that outlives the current trace, such as a timer, outside of it */
export const untraced = <T>(run: () => T) => context.exit(run);

/** Starts a trace and hands over the finished tree, whether the work succeeded or not */
export const startTrace = async <T>(
  session: string,
  name: string,
  run: () => Promise<T>,
  onEnd: (root: CallSpan) => void,
) => {
  const root = createCall(name);
  const origin = performance.now();
  try {
    return await context.run({ session, origin, parent: root }, () =>
      measure(root, origin, run),
    );
  } finally {
    untraced(() => onEnd(root));
  }
};

const callInside = <T>(
  { session, origin, parent }: Context,
  name: string,
  about: string,
  run: () => Promise<T>,
) => {
  const span = createCall(name, about, since(origin));
  parent.children.push(span);
  return context.run({ session, origin, parent: span }, () =>
    measure(span, origin, run),
  );
};

/** Names and explains a function, so it shows up in the trace of whatever calls it */
export const traced =
  <Args extends unknown[], T>(
    name: string,
    about: string,
    fn: (...args: Args) => Promise<T>,
  ) =>
  (...args: Args): Promise<T> => {
    const current = context.getStore();
    return current
      ? callInside(current, name, about, () => fn(...args))
      : fn(...args);
  };

export const traceQuery = <T extends { rowCount: number | null }>(
  sql: string,
  params: readonly unknown[],
  run: () => Promise<T>,
) => {
  const current = context.getStore();
  if (!current) return run();
  const span: QuerySpan = {
    kind: "query",
    sql,
    params: describeParams(sql, params),
    rows: null,
    startMs: since(current.origin),
    durationMs: 0,
  };
  current.parent.children.push(span);
  return measure(span, current.origin, async () => {
    const result = await run();
    span.rows = result.rowCount;
    return result;
  });
};
