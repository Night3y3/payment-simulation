export type { Reader } from "@repo/db/reader";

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

export interface Column {
  name: string;
  type: string;
  isKey?: boolean;
  /** The column it links to, like "User.id" */
  references?: string | null;
  /** The only values an enum column accepts */
  values?: string[] | null;
}

export interface Table {
  schema: string;
  name: string;
  columns: Column[];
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

export type RunResult = {
  /** Something was committed. That can also happen before an error */
  wasSaved: boolean;
  durationMs: number;
} & (
  | {
      ok: true;
      statements: StatementResult[];
      /** A transaction was left open, so it was rolled back */
      wasUndone: boolean;
    }
  | { ok: false; error: SqlError }
);
