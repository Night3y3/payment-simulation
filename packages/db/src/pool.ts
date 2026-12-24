import { Pool, type PoolClient } from "pg";

type Query = (...args: unknown[]) => Promise<unknown>;

const isBegin = (query: unknown) =>
  typeof query === "object" &&
  query !== null &&
  "text" in query &&
  typeof query.text === "string" &&
  query.text.startsWith("begin");

// Drizzle keeps the connection when BEGIN fails, which would drain the pool one drop at a time
const releaseWhenBeginFails = (client: PoolClient) => {
  const target = client as unknown as { query: Query };
  const query = target.query.bind(client);
  target.query = async (...args) => {
    if (!isBegin(args[0])) return query(...args);
    try {
      return await query(...args);
    } catch (error) {
      client.release(true);
      throw error;
    }
  };
};

export const createPool = (connectionString: string) => {
  // Timestamps are stored without a time zone and read as UTC, so defaults must be UTC too
  const pool = new Pool({ connectionString, options: "-c TimeZone=UTC" });
  pool.on("connect", releaseWhenBeginFails);
  return pool;
};
