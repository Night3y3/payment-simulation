import { DrizzleQueryError } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { DatabaseError, Pool } from "pg";

const UNIQUE_VIOLATION = "23505";

const createClient = () => {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  // Timestamps are stored without a time zone and read as UTC, so defaults must be UTC too
  return drizzle(new Pool({ connectionString, options: "-c TimeZone=UTC" }));
};

type Database = ReturnType<typeof createClient>;
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

const globalForDb = globalThis as typeof globalThis & { db?: Database };

export const db = globalForDb.db ?? createClient();

if (process.env.NODE_ENV !== "production") globalForDb.db = db;

export const isUniqueViolation = (error: unknown) =>
  error instanceof DrizzleQueryError &&
  error.cause instanceof DatabaseError &&
  error.cause.code === UNIQUE_VIOLATION;

export const requireRow = <T>([row]: T[]) => {
  if (!row) throw new Error("Expected the database to return a row");
  return row;
};
