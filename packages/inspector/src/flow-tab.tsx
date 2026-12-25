import type { QuerySpan, Span } from "@repo/trace/types";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@repo/ui/components/collapsible";
import { APP_NAMES } from "./app-names";
import { describeQuery, describeRows } from "./describe-query";
import type { ServiceSpan } from "./link-recordings";
import { QueryCard } from "./query-card";
import { RecordingList } from "./recording-list";
import { Toolbar } from "./toolbar";
import type { Recording, Recordings } from "./use-recordings";

const MIN_BAR_PERCENT = 1;

const TRANSACTION_STEPS: Record<string, string> = {
  begin: "Start a transaction",
  commit: "Save the transaction",
  rollback: "Undo the transaction",
};

const countCalls = (spans: Span[]): number =>
  spans.reduce(
    (total, span) =>
      span.kind === "call" ? total + 1 + countCalls(span.children) : total,
    0,
  );

const endOf = (span: Span): number => {
  const end = span.startMs + span.durationMs;
  return span.kind === "query"
    ? end
    : Math.max(end, ...span.children.map(endOf));
};

const summarize = ({ root }: Recording) => {
  const count = countCalls(root.children);
  const calls = count === 1 ? "1 function" : `${count} functions`;
  return `${calls}, ${root.durationMs} ms`;
};

const TimeBar = ({ span, totalMs }: { span: Span; totalMs: number }) => {
  const percent = (ms: number) => (totalMs ? (ms / totalMs) * 100 : 0);
  return (
    <span
      aria-hidden="true"
      className="mt-1.5 block h-1 overflow-hidden rounded-full bg-border/60"
    >
      <span
        className="block h-full rounded-full bg-primary"
        style={{
          marginLeft: `${Math.min(percent(span.startMs), 100 - MIN_BAR_PERCENT)}%`,
          width: `${Math.max(percent(span.durationMs), MIN_BAR_PERCENT)}%`,
        }}
      />
    </span>
  );
};

const Duration = ({ ms }: { ms: number }) => (
  <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
    {ms} ms
  </span>
);

const QueryNode = ({
  query,
  totalMs,
}: {
  query: QuerySpan;
  totalMs: number;
}) => {
  const transactionStep = TRANSACTION_STEPS[query.sql];
  if (transactionStep) {
    return (
      <p className="py-1 text-sm text-muted-foreground">{transactionStep}</p>
    );
  }
  const rows = describeRows(query);
  return (
    <Collapsible className="py-1">
      <CollapsibleTrigger className="block w-full rounded-lg text-left">
        <span className="flex items-baseline justify-between gap-3">
          <span className="min-w-0">
            <span className="text-primary underline decoration-border underline-offset-4">
              {describeQuery(query.sql)}
            </span>
            {rows && (
              <span className="ml-2 text-sm text-muted-foreground">{rows}</span>
            )}
          </span>
          <Duration ms={query.durationMs} />
        </span>
        <TimeBar span={query} totalMs={totalMs} />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="mb-2 mt-3">
          <QueryCard query={query} view="actual" />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
};

const CallNode = ({
  call,
  totalMs,
}: {
  call: ServiceSpan;
  totalMs: number;
}) => (
  <div
    className={call.app ? "my-2 rounded-xl bg-background px-3 py-2" : "py-1"}
  >
    {call.app && (
      <p className="mb-1 text-sm font-semibold text-primary">
        In the {APP_NAMES[call.app] ?? call.app}
      </p>
    )}
    <div className="flex items-baseline justify-between gap-3">
      <p className="min-w-0 break-words font-mono text-[0.8125rem] font-semibold">
        {call.app ? call.name : `${call.name}()`}
      </p>
      <Duration ms={call.durationMs} />
    </div>
    {call.about && (
      <p className="text-sm text-muted-foreground">{call.about}</p>
    )}
    {call.error && (
      <p className="text-sm text-destructive">Stopped: {call.error}</p>
    )}
    <TimeBar span={call} totalMs={totalMs} />
    <Nodes spans={call.children} totalMs={totalMs} />
  </div>
);

const Nodes = ({ spans, totalMs }: { spans: Span[]; totalMs: number }) =>
  spans.length > 0 && (
    <ol className="mt-1 border-l border-border pl-3">
      {spans.map((span, index) => (
        <li key={index}>
          {span.kind === "query" ? (
            <QueryNode query={span} totalMs={totalMs} />
          ) : (
            <CallNode call={span} totalMs={totalMs} />
          )}
        </li>
      ))}
    </ol>
  );

const Flow = ({ root }: Recording) =>
  root.children.length ? (
    <Nodes spans={root.children} totalMs={endOf(root)} />
  ) : (
    <p className="text-muted-foreground">
      This called no functions that are recorded.
    </p>
  );

interface FlowTabProps extends Recordings {
  onClear: () => void;
}

export const FlowTab = ({ status, items, onClear }: FlowTabProps) => (
  <>
    <Toolbar canClear={items.length > 0} onClear={onClear}>
      <p className="text-sm text-muted-foreground">
        Bars show when each step ran. Tap a query to see it.
      </p>
    </Toolbar>
    <RecordingList status={status} items={items} summarize={summarize}>
      {(recording) => <Flow {...recording} />}
    </RecordingList>
  </>
);
