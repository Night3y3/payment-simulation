import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@repo/ui/components/collapsible";
import { type ReactNode, useState } from "react";
import { APP_NAMES } from "./app-names";
import { Chevron } from "./chevron";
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
    return (
      <p
        className={`px-5 py-5 text-muted-foreground ${status === "loading" ? "inspector-late" : ""}`}
      >
        {EMPTY[status]}
      </p>
    );
  }
  return (
    <>
      {status === "unreachable" && (
        <p role="status" className="px-5 pt-4 text-destructive">
          {EMPTY.unreachable}
        </p>
      )}
      <ol className="divide-y divide-border/70">
        {items.map((recording) => {
          const { id, app, kind, root, startedAt } = recording;
          const isOpen = toggled[id] ?? id === newest?.id;
          return (
            <li key={id}>
              <Collapsible
                open={isOpen}
                onOpenChange={(next) => setToggled({ ...toggled, [id]: next })}
              >
                <CollapsibleTrigger className="group flex w-full items-start gap-3 px-5 py-3 text-left hover:bg-accent/60 transition-colors">
                  <Chevron />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">
                      {kind === "page" ? `Opened ${root.name}` : root.name}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {`${KIND_NAMES[kind]} ${APP_NAMES[app] ?? app}, ${summarize(recording)}`}
                    </span>
                  </span>
                  <time
                    dateTime={startedAt}
                    className="shrink-0 pt-0.5 text-sm tabular-nums text-muted-foreground"
                  >
                    {timeFormat.format(new Date(startedAt))}
                  </time>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="px-5 pb-5">
                    {root.error && (
                      <p className="mb-4 rounded-xl bg-destructive/10 px-4 py-3">
                        Stopped: {root.error}
                      </p>
                    )}
                    {children(recording)}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </li>
          );
        })}
      </ol>
    </>
  );
};
