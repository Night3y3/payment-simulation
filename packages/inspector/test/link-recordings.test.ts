import type { CallSpan, Span } from "@repo/trace/types";
import { expect, it } from "vitest";
import { linkRecordings } from "../src/link-recordings";
import type { Recording } from "../src/use-recordings";

const call = (name: string, children: Span[] = [], id?: string): CallSpan => ({
  kind: "call",
  name,
  id,
  startMs: 1,
  durationMs: 5,
  children,
});

const recording = (
  details: Partial<Recording> & { root: CallSpan },
): Recording => ({
  id: 1,
  app: "wallet",
  kind: "action",
  parent: null,
  startedAt: "2026-12-25T00:00:00.000Z",
  ...details,
});

it("nests a chain of services inside the calls that started them", () => {
  const linked = linkRecordings([
    recording({
      app: "webhook",
      kind: "request",
      parent: "b",
      startedAt: "2026-12-25T00:00:00.020Z",
      root: call("webhook"),
    }),
    recording({
      app: "bank",
      kind: "request",
      parent: "a",
      startedAt: "2026-12-25T00:00:00.010Z",
      root: call("bank", [call("send", [], "b")]),
    }),
    recording({ root: call("tap", [call("post", [], "a")]) }),
  ]);
  expect(linked).toHaveLength(1);
  expect(linked[0]?.root).toMatchObject({
    name: "tap",
    children: [
      {
        name: "post",
        children: [
          {
            name: "bank",
            app: "bank",
            startMs: 11,
            children: [
              {
                name: "send",
                startMs: 11,
                children: [{ name: "webhook", app: "webhook", startMs: 21 }],
              },
            ],
          },
        ],
      },
    ],
  });
});

it("leaves out a request whose caller is not here yet", () => {
  const orphan = recording({
    kind: "request",
    parent: "missing",
    root: call("bank"),
  });
  expect(linkRecordings([orphan])).toEqual([]);
});
