import { drizzle } from "drizzle-orm/pg-proxy";
import type { Reader, RunResult, Snapshot, Table } from "./types";

export type Request =
  | { type: "open"; snapshot: Snapshot }
  | { type: "run"; sql: string }
  | { type: "query"; sql: string; params: unknown[] };

interface Waiting {
  resolve: (result: unknown) => void;
  reject: (error: Error) => void;
}

interface Reply {
  id: number;
  result?: unknown;
  error?: string;
}

const LIST_TABLES = `
  SELECT n.nspname, c.relname, json_agg(
    json_build_object(
      'name', a.attname,
      'type', format_type(a.atttypid, NULL),
      'isKey', EXISTS (
        SELECT 1 FROM pg_constraint k
        WHERE k.conrelid = c.oid AND k.contype = 'p' AND a.attnum = ANY(k.conkey)
      ),
      'references', (
        SELECT target.relname || '.' || target_column.attname
        FROM pg_constraint f
        JOIN pg_class target ON target.oid = f.confrelid
        JOIN pg_attribute target_column
          ON target_column.attrelid = target.oid
          AND target_column.attnum = f.confkey[1]
        WHERE f.conrelid = c.oid AND f.contype = 'f' AND f.conkey = ARRAY[a.attnum]
      ),
      'values', (
        SELECT json_agg(e.enumlabel ORDER BY e.enumsortorder)
        FROM pg_enum e WHERE e.enumtypid = a.atttypid
      )
    )
    ORDER BY a.attnum
  )
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0
  WHERE c.relkind = 'r' AND n.nspname IN ('public', 'bank')
  GROUP BY n.nspname, c.relname
  ORDER BY n.nspname DESC, c.relname
`;

type Query = (sql: string) => Promise<unknown[]>;

export const listTables = async (query: Query): Promise<Table[]> => {
  const rows = (await query(LIST_TABLES)) as [string, string, string][];
  return rows.map(([schema, name, columns]) => ({
    schema,
    name,
    columns: JSON.parse(columns),
  }));
};

const RUN_TIMEOUT_MS = 10_000;
const OPEN_TIMEOUT_MS = 60_000;

export class StoppedError extends Error {}

export interface Connection {
  db: Reader;
  tables: Table[];
  run: (sql: string) => Promise<RunResult>;
  close: () => void;
}

export const connect = async (snapshot: Snapshot): Promise<Connection> => {
  const worker = new Worker(new URL("./worker.ts", import.meta.url), {
    type: "module",
  });
  const waiting = new Map<number, Waiting>();
  let lastId = 0;

  const stop = (error: Error) => {
    worker.terminate();
    for (const { reject } of waiting.values()) reject(error);
    waiting.clear();
  };
  worker.onerror = ({ message }) =>
    stop(new Error(message || "Your browser could not start Postgres"));
  worker.onmessage = ({ data: { id, result, error } }: MessageEvent<Reply>) => {
    const reply = waiting.get(id);
    waiting.delete(id);
    if (error === undefined) reply?.resolve(result);
    else reply?.reject(new Error(error));
  };

  const send = <T>(request: Request) =>
    new Promise<unknown>((resolve, reject) => {
      const id = ++lastId;
      waiting.set(id, { resolve, reject });
      worker.postMessage({ id, request });
    }) as Promise<T>;

  const query = (sql: string, params: unknown[] = []) =>
    send<unknown[]>({ type: "query", sql, params });

  // Postgres cannot be interrupted here, so work that never ends takes the worker with it
  const within = async <T>(ms: number, message: string, work: Promise<T>) => {
    const timer = setTimeout(() => stop(new StoppedError(message)), ms);
    try {
      return await work;
    } finally {
      clearTimeout(timer);
    }
  };
  const open = async () => {
    await send({ type: "open", snapshot });
    return listTables(query);
  };

  try {
    const tables = await within(
      OPEN_TIMEOUT_MS,
      "Postgres took too long to start",
      open(),
    );
    return {
      db: drizzle(async (sql, params) => ({ rows: await query(sql, params) })),
      tables,
      run: (sql) =>
        within(
          RUN_TIMEOUT_MS,
          "This ran for more than 10 seconds",
          send<RunResult>({ type: "run", sql }),
        ),
      close: () => stop(new StoppedError("Practice ended")),
    };
  } catch (error) {
    worker.terminate();
    throw error;
  }
};
