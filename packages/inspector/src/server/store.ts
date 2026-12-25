import { db, type Transaction } from "@repo/db/client";
import { type Trace, traces } from "@repo/db/schema";
import { and, desc, eq, lt, lte, sql } from "drizzle-orm";

const TRACES_KEPT = 100;
const MAX_AGE_MS = 24 * 60 * 60_000;

type NewTrace = Omit<Trace, "id">;
/** Leaves out the session, which scripts on the page must not see */
type ListedTrace = Omit<Trace, "session">;

const listedColumns = {
  id: traces.id,
  parent: traces.parent,
  app: traces.app,
  kind: traces.kind,
  startedAt: traces.startedAt,
  root: traces.root,
};

export interface TraceList {
  version: string;
  traces: ListedTrace[];
}

/** Keeps the id, so a page that refreshes itself stays open in the panel */
const replaceRepeatedPage = async (tx: Transaction, trace: NewTrace) => {
  const { session, app, kind, root } = trace;
  if (kind !== "page") return false;
  const [latest] = await tx
    .select()
    .from(traces)
    .where(eq(traces.session, session))
    .orderBy(desc(traces.id))
    .limit(1);
  const isRepeat =
    latest?.kind === "page" &&
    latest.app === app &&
    latest.root.name === root.name;
  if (!isRepeat) return false;
  await tx.update(traces).set(trace).where(eq(traces.id, latest.id));
  return true;
};

const dropOldest = async (tx: Transaction, session: string) => {
  const [oldest] = await tx
    .select({ id: traces.id })
    .from(traces)
    .where(eq(traces.session, session))
    .orderBy(desc(traces.id))
    .offset(TRACES_KEPT)
    .limit(1);
  if (!oldest) return;
  await tx
    .delete(traces)
    .where(and(eq(traces.session, session), lte(traces.id, oldest.id)));
};

export const saveTrace = (trace: NewTrace) =>
  db.transaction(async (tx) => {
    // Two saves at once would each miss the other and list the same page twice
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtextextended(${trace.session}, 0))`,
    );
    // Pages that refresh themselves would push everything else out
    if (await replaceRepeatedPage(tx, trace)) return;
    await tx.insert(traces).values(trace);
    await dropOldest(tx, trace.session);
  });

/** Returns null when nothing changed since the given version */
export const listTraces = async (
  session: string,
  version: unknown,
): Promise<TraceList | null> => {
  const saved = await db
    .select({ id: traces.id, startedAt: traces.startedAt })
    .from(traces)
    .where(eq(traces.session, session))
    .orderBy(desc(traces.id));
  // Only the newest one can change without getting a new id
  const current = [
    saved[0]?.startedAt.getTime(),
    ...saved.map(({ id }) => id),
  ].join();
  if (current === version) return null;
  return {
    version: current,
    traces: await db
      .select(listedColumns)
      .from(traces)
      .where(eq(traces.session, session))
      .orderBy(desc(traces.id)),
  };
};

export const clearTraces = (session: string) =>
  db.delete(traces).where(eq(traces.session, session));

export const dropExpiredTraces = () =>
  db
    .delete(traces)
    .where(lt(traces.startedAt, new Date(Date.now() - MAX_AGE_MS)));
