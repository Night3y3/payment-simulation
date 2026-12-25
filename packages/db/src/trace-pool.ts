import { isTracing, traceQuery } from "@repo/trace";
import type { Pool, QueryResult } from "pg";

type Query = (...args: unknown[]) => Promise<QueryResult>;

const traceQueries = (client: object) => {
  const target = client as { query: Query };
  const query = target.query.bind(client);
  target.query = (...args) => {
    const [config, params] = args as [{ text: string }, unknown[] | undefined];
    // The pool passes a callback when it runs a query that is already recorded
    const isInternal = typeof args.at(-1) === "function";
    if (isInternal || !isTracing()) return query(...args);
    return traceQuery(config.text, params ?? [], () => query(...args));
  };
};

export const tracePool = (pool: Pool) => {
  traceQueries(pool);
  pool.on("connect", traceQueries);
  return pool;
};
