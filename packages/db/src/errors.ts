import { DrizzleQueryError } from "drizzle-orm";
import { DatabaseError } from "pg";

const UNIQUE_VIOLATION = "23505";

export const isUniqueViolation = (error: unknown) =>
  error instanceof DrizzleQueryError &&
  error.cause instanceof DatabaseError &&
  error.cause.code === UNIQUE_VIOLATION;

const describeCause = (cause: Error | undefined) =>
  cause instanceof DatabaseError
    ? `PostgreSQL error ${cause.code}`
    : (cause?.message ?? "unknown cause");

/** Drizzle puts query values, such as password hashes, in its messages. Keep them out of logs */
export const withoutValues = (error: unknown) =>
  error instanceof DrizzleQueryError
    ? new Error(`Query failed, ${describeCause(error.cause)}: ${error.query}`)
    : error;
