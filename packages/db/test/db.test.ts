import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import type { PoolClient } from "pg";
import { afterAll, expect, it } from "vitest";
import { isUniqueViolation, withoutValues } from "../src/errors";
import { createPool } from "../src/pool";
import { users } from "../src/schema";

const pool = createPool(process.env.DATABASE_URL ?? "");
const db = drizzle(pool);

afterAll(() => pool.end());

const insertUser = (number: string, password = "hash") =>
  db.insert(users).values({ number, password });

const failure = (work: Promise<unknown>) =>
  work.then(
    () => undefined,
    (error: unknown) => error,
  );

it("gives the connection back when a transaction cannot start", async () => {
  const closingPool = createPool(process.env.DATABASE_URL ?? "");
  closingPool.on("acquire", (client: PoolClient & { end: () => void }) =>
    client.end(),
  );
  const run = drizzle(closingPool).transaction((tx) =>
    tx.execute(sql`select 1`),
  );
  expect(await failure(run)).toBeInstanceOf(Error);
  expect(closingPool.totalCount).toBe(0);
});

it("recognises a value that is already taken", async () => {
  const number = randomUUID();
  await insertUser(number);
  expect(isUniqueViolation(await failure(insertUser(number)))).toBe(true);
});

it("keeps values out of the error that gets logged", async () => {
  const number = randomUUID();
  await insertUser(number);
  const error = await failure(insertUser(number, "secret-hash"));
  expect(String(error)).toContain("secret-hash");
  const logged = withoutValues(error) as Error;
  expect(logged.message).toContain("PostgreSQL error 23505: insert into");
  expect(`${logged.stack} ${JSON.stringify(logged)}`).not.toMatch(
    new RegExp(`secret-hash|${number}`),
  );
  expect(logged.cause).toBeUndefined();
});
