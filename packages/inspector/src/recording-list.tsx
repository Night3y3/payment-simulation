import { type ReactNode, useState } from "react";
import { APP_NAMES } from "./app-names";
import type { Recording, Recordings } from "./use-recordings";

const KIND_NAMES: Record<Recording["kind"], string> = {
  action: "Tap in the",
  page: "Page load in the",
  background: "By itself, in the",
  request: "Request to the",
};

const EMPTY: Record<Recordings["status"], string> = {
  loading: "Loading…",
  on: "Tap something on the page. What it runs shows up here.",
  off: "Recording is turned off on this server.",
  unreachable: "The app is not responding. Trying again.",
};

const timeFormat = new Intl.DateTimeFormat("en-IN", { timeStyle: "medium" });

interface RecordingListProps {
  status: Recordings["status"];
  items: Recording[];
  summarize: (recording: Recording) => string;
  children: (recording: Recording) => ReactNode;
}

export const RecordingList = ({
  status,
  items,
  summarize,
  children,
}: RecordingListProps) => {
  const [toggled, setToggled] = useState<Record<number, boolean>>({});
  const newest = items.find(({ kind }) => kind === "action") ?? items[0];

  if (!items.length) {
    return <p className="px-5 py-5 text-muted">{EMPTY[status]}</p>;
  }
  return (
    <>
      {status === "unreachable" && (
        <p role="status" className="px-5 pt-4 text-negative">
          {EMPTY.unreachable}
        </p>
      )}
      <ol className="divide-y divide-line">
        {items.map((recording) => {
          const { id, app, kind, root, startedAt } = recording;
          const isOpen = toggled[id] ?? id === newest?.id;
          return (
            <li key={id}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setToggled({ ...toggled, [id]: !isOpen })}
                className="flex w-full items-start gap-3 px-5 py-3 text-left hover:bg-accent-soft/60"
              >
                <span
                  aria-hidden="true"
                  className={`mt-2 h-2 w-2 shrink-0 border-b-2 border-r-2 border-muted transition-transform motion-reduce:transition-none ${isOpen ? "rotate-45" : "-rotate-45"}`}
                />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">
                    {kind === "page" ? `Opened ${root.name}` : root.name}
                  </span>
                  <span className="block text-sm text-muted">
                    {`${KIND_NAMES[kind]} ${APP_NAMES[app] ?? app}, ${summarize(recording)}`}
                  </span>
                </span>
                <time
                  dateTime={startedAt}
                  className="shrink-0 pt-0.5 text-sm tabular-nums text-muted"
                >
                  {timeFormat.format(new Date(startedAt))}
                </time>
              </button>
              {isOpen && (
                <div className="px-5 pb-5">
                  {root.error && (
                    <p className="mb-4 border-l-4 border-negative pl-3">
                      Stopped: {root.error}
                    </p>
                  )}
                  {children(recording)}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
};
