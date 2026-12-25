import { drizzle } from "drizzle-orm/node-postgres";
import { createPool } from "./pool";
import { tracePool } from "./trace-pool";

const createClient = () => {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  return drizzle(tracePool(createPool(connectionString)));
};

type Database = ReturnType<typeof createClient>;
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

const globalForDb = globalThis as typeof globalThis & { db?: Database };

export const db = globalForDb.db ?? createClient();

if (process.env.NODE_ENV !== "production") globalForDb.db = db;

export const requireRow = <T>([row]: T[]) => {
  if (!row) throw new Error("Expected the database to return a row");
  return row;
};
