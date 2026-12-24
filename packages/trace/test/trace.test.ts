import { expect, it, vi } from "vitest";
import {
  currentSession,
  TRACE_HEADER,
  traceHeaders,
  isTracing,
  startTrace,
  traced,
  traceQuery,
  untraced,
} from "../src/trace";
import type { CallSpan } from "../src/types";

const SESSION = "00000000-0000-4000-8000-000000000000";

const pause = (ms = 1) => new Promise((resolve) => setTimeout(resolve, ms));

const query = (sql: string) =>
  traceQuery(sql, [], async () => {
    await pause();
    return { rowCount: 1 };
  });

const collect = async (run: () => Promise<unknown>) => {
  const onEnd = vi.fn<(root: CallSpan) => void>();
  await startTrace(SESSION, "root", run, onEnd).catch(() => undefined);
  expect(onEnd).toHaveBeenCalledOnce();
  return onEnd.mock.calls[0]![0];
};

const outline = ({ name, children }: CallSpan): unknown => ({
  [name]: children.map((child) =>
    child.kind === "call" ? outline(child) : child.sql,
  ),
});

it("nests calls and queries where they happened", async () => {
  const inner = traced("inner", "", () => query("second"));
  const outer = traced("outer", "", async () => {
    await query("first");
    await inner();
  });
  expect(outline(await collect(outer))).toEqual({
    root: [{ outer: ["first", { inner: ["second"] }] }],
  });
});

it("keeps traces that run at the same time apart", async () => {
  const roots = await Promise.all(
    ["a", "b", "c"].map((name) =>
      collect(async () => {
        await pause(name === "a" ? 5 : 1);
        await Promise.all([query(`${name}1`), query(`${name}2`)]);
      }),
    ),
  );
  expect(roots.map(outline)).toEqual([
    { root: ["a1", "a2"] },
    { root: ["b1", "b2"] },
    { root: ["c1", "c2"] },
  ]);
});

it("does nothing outside a trace", async () => {
  expect(isTracing()).toBe(false);
  await expect(traced("call", "", () => query("select"))()).resolves.toEqual({
    rowCount: 1,
  });
});

it("leaves out work that outlives the trace", async () => {
  const root = await collect(async () => {
    await untraced(() => query("later"));
  });
  expect(root.children).toEqual([]);
});

it("records the reason for a failure without the values", async () => {
  const root = await collect(() => {
    throw new Error("Failed query: insert $1 params: secret", {
      cause: new Error("duplicate key"),
    });
  });
  expect(root.error).toBe("duplicate key");
});

it("does not treat a Next.js redirect as a failure", async () => {
  const root = await collect(() => {
    throw Object.assign(new Error("NEXT_REDIRECT"), {
      digest: "NEXT_REDIRECT;replace;/signin",
    });
  });
  expect(root.error).toBeUndefined();
});

it("tells another service which call it belongs to", async () => {
  expect(traceHeaders()).toEqual({});
  let header: string | undefined;
  const root = await collect(
    traced("call", "", async () => {
      expect(currentSession()).toBe(SESSION);
      header = traceHeaders()[TRACE_HEADER];
      expect(traceHeaders()[TRACE_HEADER]).toBe(header);
    }),
  );
  const [call] = root.children as CallSpan[];
  expect(header).toBe(`${SESSION}/${call?.id}`);
});
