import { randomUUID } from "node:crypto";
import { setTimeout } from "node:timers/promises";
import { db } from "@repo/db/client";
import { merchants, traces, users } from "@repo/db/schema";
import { startTrace } from "@repo/trace";
import type { CallSpan } from "@repo/trace/types";
import { eq, sql } from "drizzle-orm";
import { afterAll, expect, it, vi } from "vitest";
import { record } from "../src/server/record";
import { readSession } from "../src/server/session";
import { clearTraces, listTraces, saveTrace } from "../src/server/store";

afterAll(() => db.$client.end());

const root = (name: string): CallSpan => ({
  kind: "call",
  name,
  startMs: 0,
  durationMs: 1,
  children: [],
});

const save = (session: string, name: string, kind: "action" | "page") =>
  saveTrace({
    session,
    parent: null,
    app: "wallet",
    kind,
    startedAt: new Date(),
    root: root(name),
  });

const namesOf = async (session: string) =>
  (await listTraces(session, null))?.traces.map((trace) => trace.root.name);

it("shows a browser only its own traces", async () => {
  const [mine, theirs] = [randomUUID(), randomUUID()];
  await save(mine, "Mine", "action");
  await save(theirs, "Theirs", "action");
  expect(await namesOf(mine)).toEqual(["Mine"]);
  expect(JSON.stringify(await listTraces(mine, null))).not.toContain(mine);
  await clearTraces(mine);
  expect(await namesOf(mine)).toEqual([]);
  expect(await namesOf(theirs)).toEqual(["Theirs"]);
});

it("keeps one copy of a page that refreshes itself", async () => {
  const session = randomUUID();
  for (const [name, kind] of [
    ["Transfers", "page"],
    ["Transfers", "page"],
    ["Withdraw", "action"],
    ["Transfers", "page"],
  ] as const) {
    await save(session, name, kind);
  }
  expect(await namesOf(session)).toEqual([
    "Transfers",
    "Withdraw",
    "Transfers",
  ]);
});

it("keeps one copy when a page refreshes before the last save is done", async () => {
  // Opens the connections first, so the saves really overlap
  const warmUps = Array.from({ length: 5 }, () =>
    db.execute(sql`SELECT pg_sleep(0.05)`),
  );
  await Promise.all(warmUps);
  const session = randomUUID();
  await Promise.all(warmUps.map(() => save(session, "Payments", "page")));
  expect(await namesOf(session)).toEqual(["Payments"]);
});

it("keeps the id of a page that refreshes itself, and still reports the change", async () => {
  const session = randomUUID();
  await save(session, "Transfers", "page");
  const first = await listTraces(session, null);
  await setTimeout(2);
  await save(session, "Transfers", "page");
  const second = await listTraces(session, first?.version);
  expect(second?.traces.map(({ id }) => id)).toEqual(
    first?.traces.map(({ id }) => id),
  );
});

it("keeps the previous copy of a page when saving the next one fails", async () => {
  const session = randomUUID();
  await save(session, "Transfers", "page");
  const invalid = saveTrace({
    session,
    parent: null,
    app: "wallet",
    kind: "page",
    startedAt: new Date(8.64e15),
    root: root("Transfers"),
  });
  await expect(invalid).rejects.toThrow();
  expect(await namesOf(session)).toEqual(["Transfers"]);
});

it("keeps the newest 100", async () => {
  const session = randomUUID();
  for (let index = 1; index <= 103; index++) {
    await save(session, `Tap ${index}`, "action");
  }
  const names = await namesOf(session);
  expect(names).toHaveLength(100);
  expect(names?.[0]).toBe("Tap 103");
});

it("answers with nothing when the version has not changed", async () => {
  const session = randomUUID();
  await save(session, "Tap", "action");
  const list = await listTraces(session, null);
  expect(await listTraces(session, list?.version)).toBeNull();
  await save(session, "Tap", "action");
  expect(await listTraces(session, list?.version)).not.toBeNull();
});

it("records every query in a transaction, and none without a session", async () => {
  const insertMerchant = () =>
    db.transaction(async (tx) => {
      await tx.insert(merchants).values({
        email: `${randomUUID()}@paysim.test`,
        password: "$2b$10$abcdefghijklmnopqrstuv",
      });
    });
  const details = {
    app: "merchant",
    kind: "action",
    name: "Register",
  } as const;
  await record({ ...details, session: undefined }, insertMerchant);

  const session = randomUUID();
  await record({ ...details, session }, insertMerchant);
  await vi.waitFor(async () => expect(await namesOf(session)).toHaveLength(1));
  const [trace] = await db
    .select()
    .from(traces)
    .where(eq(traces.session, session));
  const queries = trace?.root.children.map((span) =>
    span.kind === "query" ? span.sql.split(" ")[0] : span.name,
  );
  expect(queries).toEqual(["begin", "insert", "commit"]);
  expect(JSON.stringify(trace?.root)).not.toContain("$2b$");
});

it("credits each query to its own trace when many run at once", async () => {
  const roots = await Promise.all(
    Array.from(
      { length: 8 },
      (_, id) =>
        new Promise<[number, CallSpan]>((resolve) => {
          const run = () =>
            db.transaction(async (tx) => {
              await tx.execute(sql`select pg_sleep(0.005)`);
              await tx.select().from(users).where(eq(users.id, id));
              await db.select().from(users).where(eq(users.id, id));
            });
          void startTrace(randomUUID(), "tap", run, (span) =>
            resolve([id, span]),
          );
        }),
    ),
  );
  for (const [id, { children }] of roots) {
    expect(children).toHaveLength(5);
    const values = children.flatMap((span) =>
      span.kind === "query" ? span.params.map(({ value }) => value) : [],
    );
    expect(values).toEqual([id, id]);
  }
});

it("ignores a session cookie that is not one of ours", () => {
  expect(readSession("not-a-session")).toBeUndefined();
  expect(readSession(undefined)).toBeUndefined();
  const session = randomUUID();
  expect(readSession(session)).toBe(session);
  vi.stubEnv("INSPECTOR", "off");
  expect(readSession(session)).toBeUndefined();
  vi.unstubAllEnvs();
});
