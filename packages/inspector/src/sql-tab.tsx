import { useMemo, useState } from "react";
import {
  groupTransactions,
  listQueries,
  type Step,
  type Transaction,
} from "./describe-query";
import { QueryCard, type SqlView } from "./query-card";
import { RecordingList } from "./recording-list";
import { Toolbar } from "./toolbar";
import type { Recording, Recordings } from "./use-recordings";

const VIEWS: { id: SqlView; label: string }[] = [
  { id: "skeleton", label: "Skeleton" },
  { id: "actual", label: "Actual query" },
];

const OUTCOMES: Record<Transaction["outcome"], string> = {
  saved: "One transaction. All of it was saved together.",
  undone: "One transaction. It stopped, so none of it was saved.",
};

const countQueries = ({ root }: Recording) => {
  const count = groupTransactions(listQueries(root.children)).reduce(
    (total, step) => total + ("queries" in step ? step.queries.length : 1),
    0,
  );
  if (!count) return "no SQL";
  return `${count} ${count === 1 ? "query" : "queries"}`;
};

const Queries = ({
  recording,
  view,
}: {
  recording: Recording;
  view: SqlView;
}) => {
  const steps = useMemo(
    () => groupTransactions(listQueries(recording.root.children)),
    [recording],
  );
  if (!steps.length)
    return <p className="text-muted-foreground">This ran no SQL.</p>;
  const renderStep = (step: Step, index: number) =>
    "queries" in step ? (
      <section key={index} className="border-l-2 border-primary pl-4">
        <p className="mb-3 text-sm text-muted-foreground">
          {OUTCOMES[step.outcome]}
        </p>
        <div className="space-y-6">{step.queries.map(renderStep)}</div>
      </section>
    ) : (
      <QueryCard key={index} query={step} view={view} />
    );
  return <div className="space-y-6">{steps.map(renderStep)}</div>;
};

interface SqlTabProps extends Recordings {
  onClear: () => void;
}

export const SqlTab = ({ status, items, onClear }: SqlTabProps) => {
  const [view, setView] = useState<SqlView>("skeleton");
  return (
    <>
      <Toolbar canClear={items.length > 0} onClear={onClear}>
        <div
          role="group"
          aria-label="Show queries as"
          className="flex rounded-xl bg-background p-1"
        >
          {VIEWS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => setView(id)}
              className={`rounded-lg px-3 py-1 font-medium transition duration-200 ${view === id ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </Toolbar>
      <RecordingList status={status} items={items} summarize={countQueries}>
        {(recording) => <Queries recording={recording} view={view} />}
      </RecordingList>
    </>
  );
};
