import type { CallSpan, Span } from "@repo/trace/types";
import type { Recording } from "./use-recordings";

/** A call that ran in another service than its parent */
export interface ServiceSpan extends CallSpan {
  app?: string;
}

const shift = (span: Span, offsetMs: number): Span => {
  const moved = { ...span, startMs: span.startMs + offsetMs };
  return moved.kind === "query"
    ? moved
    : {
        ...moved,
        children: moved.children.map((child) => shift(child, offsetMs)),
      };
};

/** Puts what another service did inside the call that asked for it */
export const linkRecordings = (recordings: Recording[]) => {
  const byParent = new Map<string, Recording[]>();
  for (const recording of recordings) {
    if (!recording.parent) continue;
    const siblings = byParent.get(recording.parent) ?? [];
    byParent.set(recording.parent, [...siblings, recording]);
  }

  const link = (span: Span, traceStart: number): Span => {
    if (span.kind === "query") return span;
    const answers = (span.id ? byParent.get(span.id) : undefined) ?? [];
    const linked = answers.map(({ app, root, startedAt }): ServiceSpan => {
      const start = Date.parse(startedAt);
      const answer = link(root, start) as CallSpan;
      return { ...(shift(answer, start - traceStart) as CallSpan), app };
    });
    return {
      ...span,
      children: [
        ...span.children.map((child) => link(child, traceStart)),
        ...linked,
      ].sort((a, b) => a.startMs - b.startMs),
    };
  };

  return recordings
    .filter(({ kind }) => kind !== "request")
    .map((recording) => ({
      ...recording,
      root: link(recording.root, Date.parse(recording.startedAt)) as CallSpan,
    }));
};
