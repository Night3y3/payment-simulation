import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

/** What page queries need, so the same query runs on the server and on the practice copy */
export type Reader = Pick<PgDatabase<PgQueryResultHKT>, "select">;

/** Whose data the practice copy holds */
export type Owner =
  | { app: "wallet"; userId: number }
  | { app: "merchant"; merchantId: number }
  | { app: "bank"; customerId: number };

/** Real rows to start from, parents before children */
export interface Snapshot {
  owner: Owner;
  tables: { name: string; rows: object[] }[];
}

export interface Table {
  schema: string;
  name: string;
  columns: { name: string; type: string }[];
}

export type Cell = string | number | boolean | null;

export interface StatementResult {
  command: string;
  columns: string[];
  rows: Cell[][];
  rowCount: number;
}

export interface SqlError {
  message: string;
  hint?: string;
  /** Where in the text the problem is, counted from 1 */
  position?: number;
}

export type RunResult =
  | {
      ok: true;
      statements: StatementResult[];
      /** A transaction was left open, so it was rolled back */
      wasUndone: boolean;
      durationMs: number;
    }
  | { ok: false; error: SqlError; durationMs: number };
