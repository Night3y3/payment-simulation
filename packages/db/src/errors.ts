import type { DrizzleQueryError } from "drizzle-orm";
import { DatabaseError } from "pg";

const UNIQUE_VIOLATION = "23505";

// The dev server loads Drizzle more than once, so instanceof misses errors from another copy
const isQueryError = (error: unknown): error is DrizzleQueryError =>
  error instanceof Error && "query" in error && "params" in error;

export const isUniqueViolation = (error: unknown) =>
  isQueryError(error) &&
  error.cause instanceof DatabaseError &&
  error.cause.code === UNIQUE_VIOLATION;

const describeCause = (cause: Error | undefined) =>
  cause instanceof DatabaseError
    ? `PostgreSQL error ${cause.code}`
    : (cause?.message ?? "unknown cause");

/** Drizzle puts query values, such as password hashes, in its messages. Keep them out of logs */
export const withoutValues = (error: unknown) =>
  isQueryError(error)
    ? new Error(`Query failed, ${describeCause(error.cause)}: ${error.query}`)
    : error;
