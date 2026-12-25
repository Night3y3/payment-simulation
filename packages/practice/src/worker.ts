import type { PGlite } from "@electric-sql/pglite";
import { createDatabase, runSql } from "./database";
import type { Request } from "./connect";

let database: PGlite;

const handle = async (request: Request) => {
  if (request.type === "open") {
    database = await createDatabase(request.snapshot);
    return undefined;
  }
  if (request.type === "run") return runSql(database, request.sql);
  const { rows } = await database.query(request.sql, request.params, {
    rowMode: "array",
  });
  return rows;
};

self.onmessage = async ({
  data: { id, request },
}: MessageEvent<{ id: number; request: Request }>) => {
  try {
    self.postMessage({ id, result: await handle(request) });
  } catch (error) {
    self.postMessage({ id, error: (error as Error).message });
  }
};
