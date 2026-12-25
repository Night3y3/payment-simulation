import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

/** What page queries need, so the same query runs on the server and on the practice copy */
export type Reader = Pick<PgDatabase<PgQueryResultHKT>, "select">;
