import { db } from "@repo/db/client";
import { type Trace, traces } from "@repo/db/schema";
import { and, desc, eq, lt, lte } from "drizzle-orm";

const TRACES_KEPT = 50;
const MAX_AGE_MS = 24 * 60 * 60_000;

type NewTrace = Omit<Trace, "id">;
/** Leaves out the session, which scripts on the page must not see */
type ListedTrace = Omit<Trace, "session">;

const listedColumns = {
  id: traces.id,
  app: traces.app,
  kind: traces.kind,
  startedAt: traces.startedAt,
  root: traces.root,
};

export interface TraceList {
  version: string;
  traces: ListedTrace[];
}

const dropRepeatedPage = async ({ session, app, kind, root }: NewTrace) => {
  if (kind !== "page") return;
  const [latest] = await db
    .select()
    .from(traces)
    .where(eq(traces.session, session))
    .orderBy(desc(traces.id))
    .limit(1);
  const isRepeat =
    latest?.kind === "page" &&
    latest.app === app &&
    latest.root.name === root.name;
  if (isRepeat) await db.delete(traces).where(eq(traces.id, latest.id));
};

const dropOldest = async (session: string) => {
  const [oldest] = await db
    .select({ id: traces.id })
    .from(traces)
    .where(eq(traces.session, session))
    .orderBy(desc(traces.id))
    .offset(TRACES_KEPT)
    .limit(1);
  if (!oldest) return;
  await db
    .delete(traces)
    .where(and(eq(traces.session, session), lte(traces.id, oldest.id)));
};

export const saveTrace = async (trace: NewTrace) => {
  // Pages that refresh themselves would push everything else out
  await dropRepeatedPage(trace);
  await db.insert(traces).values(trace);
  await dropOldest(trace.session);
};

/** Returns null when nothing changed since the given version */
export const listTraces = async (
  session: string,
  version: unknown,
): Promise<TraceList | null> => {
  const ids = await db
    .select({ id: traces.id })
    .from(traces)
    .where(eq(traces.session, session))
    .orderBy(desc(traces.id));
  const current = ids.map(({ id }) => id).join();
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
