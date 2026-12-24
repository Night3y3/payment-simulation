import type { QuerySpan, Span } from "@repo/trace/types";

const TABLE =
  /^(select|insert|update|delete)\b.*?(?:from|into|update)\s+(?:"\w+"\.)?"(\w+)"/s;
const UPDATED_TABLE = /^update\s+(?:"\w+"\.)?"(\w+)"/;

const TITLES: Record<string, (table: string) => string> = {
  select: (table) => `Read ${table}`,
  insert: (table) => `Add to ${table}`,
  update: (table) => `Change ${table}`,
  delete: (table) => `Delete from ${table}`,
};

const RESULTS: Record<string, string> = {
  select: "found",
  insert: "added",
  update: "changed",
  delete: "deleted",
};

const verbOf = (sql: string) => sql.split(/\s/, 1)[0] ?? "";

export const describeQuery = (sql: string) => {
  const verb = verbOf(sql);
  const table = UPDATED_TABLE.exec(sql)?.[1] ?? TABLE.exec(sql)?.[2];
  return (table && TITLES[verb]?.(table)) ?? "Run a query";
};

export const describeRows = ({ sql, rows }: QuerySpan) => {
  const result = RESULTS[verbOf(sql)];
  if (rows === null || !result) return undefined;
  if (rows === 0) return `nothing ${result}`;
  return `${rows} ${rows === 1 ? "row" : "rows"} ${result}`;
};

export type Transaction = {
  outcome: "saved" | "undone";
  queries: QuerySpan[];
};
export type Step = QuerySpan | Transaction;

export const listQueries = (spans: Span[]): QuerySpan[] =>
  spans
    .flatMap((span) =>
      span.kind === "query" ? [span] : listQueries(span.children),
    )
    .sort((a, b) => a.startMs - b.startMs);

/** Groups the queries between begin and commit, and drops those two */
export const groupTransactions = (queries: QuerySpan[]) => {
  const steps: Step[] = [];
  let transaction: Transaction | undefined;
  for (const query of queries) {
    const verb = verbOf(query.sql);
    if (verb === "begin") {
      transaction = { outcome: "undone", queries: [] };
      steps.push(transaction);
    } else if (verb === "commit" || verb === "rollback") {
      if (transaction && verb === "commit") transaction.outcome = "saved";
      transaction = undefined;
    } else {
      (transaction?.queries ?? steps).push(query);
    }
  }
  return steps;
};
