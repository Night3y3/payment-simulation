import type { Connection } from "@repo/practice/connect";
import {
  fetchRealData,
  run,
  stopPractice,
  usePractice,
} from "@repo/practice/practice";
import type { Owner, RunResult, Table } from "@repo/practice/types";
import { Button } from "@repo/ui/components/button";
import { Notice } from "@repo/ui/notice";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { addToDraft, getDraft, keepDraft, onNewDraft, setDraft } from "./draft";
import { explainError } from "./explain-error";
import { Missions, MissionVerdict, useMissions } from "./missions";
import { ResultTable, summarize } from "./result-table";
import type { SqlEditorHandle } from "./sql-editor";
import { TableBrowser } from "./table-browser";
import { type Outcome, useWorkspace } from "./use-workspace";

const SqlEditor = lazy(async () => ({
  default: (await import("./sql-editor")).SqlEditor,
}));

const FIRST_SQL = `SELECT "type", "amount", "createdAt"
FROM "LedgerEntry"
ORDER BY "id" DESC
LIMIT 5;`;
const FIRST_BANK_SQL = `SELECT "description", "amount", "createdAt"
FROM bank."BankEntry"
ORDER BY "id" DESC
LIMIT 5;`;
const FIRST_MERCHANT_SQL = `SELECT "description", "amount", "status"
FROM "PaymentRequest"
ORDER BY "createdAt" DESC
LIMIT 5;`;

const STARTERS = {
  wallet: FIRST_SQL,
  merchant: FIRST_MERCHANT_SQL,
  bank: FIRST_BANK_SQL,
};

const Start = ({
  notice,
  isLoading,
}: {
  notice?: string;
  isLoading: boolean;
}) => (
  <div className="space-y-5 px-5 py-5">
    <div>
      <h3 className="text-xl font-semibold">Practise SQL on your own data</h3>
      <p className="mt-1 text-muted-foreground">
        You get a private copy of your rows, in a Postgres that runs in this
        browser tab. Change anything. The page beside you follows the copy, and
        the real database never sees it.
      </p>
    </div>
    {notice && <Notice tone="negative">{notice}</Notice>}
    <div>
      <Button onClick={fetchRealData} disabled={isLoading}>
        {isLoading ? "Fetching your data…" : "Fetch real data"}
      </Button>
      <p className="mt-3 text-sm text-muted-foreground">
        A refresh wipes everything you change. Fetch the real data to start
        again.{getDraft()?.text && " Your query is waiting in the editor."}
      </p>
    </div>
  </div>
);

const DropButton = ({
  label,
  hasChanges,
  onClick,
}: {
  label: string;
  hasChanges: boolean;
  onClick: () => void;
}) => {
  const [isAsking, setIsAsking] = useState(false);
  return (
    <Button
      variant={isAsking ? "destructive" : "link"}
      size="sm"
      onClick={() => (hasChanges && !isAsking ? setIsAsking(true) : onClick())}
      onBlur={() => setIsAsking(false)}
    >
      {isAsking ? "Drop my changes" : label}
    </Button>
  );
};

const toSchema = (tables: Table[]) =>
  Object.fromEntries(
    tables.map(({ schema, name, columns }) => [
      schema === "public" ? name : `${schema}.${name}`,
      columns.map((column) => column.name),
    ]),
  );

const PracticeWorkspace = ({
  connection,
  owner,
}: {
  connection: Connection;
  owner: Owner;
}) => {
  const { tables } = connection;
  const editor = useRef<SqlEditorHandle>(null);
  const [workspace, update] = useWorkspace(connection);
  const { outcome, progress } = workspace;
  const missions = useMissions({
    owner,
    workspace,
    onChange: update,
    onWrite: (text) => setDraft({ text }),
  });
  const [isRunning, setIsRunning] = useState(false);
  const schema = useMemo(() => toSchema(tables), [tables]);

  useEffect(() => onNewDraft((draft) => editor.current?.setDraft(draft)), []);

  const runEditor = async () => {
    if (!editor.current || isRunning) return;
    const { text, ...position } = editor.current.getSql();
    if (!text.trim()) return;
    setIsRunning(true);
    const result = await run(text);
    setIsRunning(false);
    if (!result) return;
    update({
      outcome: { result, sql: text, ...position },
      progress: progress && { ...progress, feedback: [] },
    });
  };

  return (
    <>
      <Missions {...missions} />
      <div className="mx-5 mt-4 rounded-2xl border border-border/70 bg-card shadow-sm transition duration-200 focus-within:border-ring focus-within:ring-4 focus-within:ring-ring/15">
        <Suspense fallback={<div className="h-[11.375rem]" />}>
          <SqlEditor
            ref={editor}
            initialDraft={getDraft() ?? { text: STARTERS[owner.app] }}
            tables={schema}
            onChange={keepDraft}
            onRun={runEditor}
          />
          <div className="flex items-center justify-between gap-3 border-t border-border/70 px-4 py-2.5">
            <p className="text-sm text-muted-foreground">
              Select a part to run only that. Ctrl or ⌘ Enter runs it.
            </p>
            <Button onClick={runEditor} aria-disabled={isRunning}>
              {isRunning ? "Running…" : "Run"}
            </Button>
          </div>
        </Suspense>
      </div>
      <p aria-live="polite" className="sr-only">
        {outcome && announce(outcome.result)}
      </p>
      <div className="px-5 py-5">
        {outcome && (
          <RunOutcome
            {...outcome}
            tables={tables}
            onLocate={(position) => editor.current?.select(position)}
          />
        )}
      </div>
      <MissionVerdict {...missions} />
      <TableBrowser tables={tables} onPick={addToDraft} />
    </>
  );
};

const announce = (result: RunResult) =>
  result.ok
    ? result.statements.map(summarize).join(", ")
    : result.error.message;

const RunOutcome = ({
  result,
  sql,
  from,
  firstLine,
  tables,
  onLocate,
}: Outcome & { tables: Table[]; onLocate: (position: number) => void }) => {
  if (!result.ok) {
    const { message, advice, line } = explainError(result.error, sql, tables);
    const { position } = result.error;
    return (
      <div className="rounded-xl bg-destructive/10 px-4 py-3 duration-300 animate-in fade-in-0">
        <p className="break-words font-medium text-destructive">{message}</p>
        {advice && <p className="mt-1">{advice}</p>}
        <p className="mt-1 text-sm text-muted-foreground">
          {result.wasSaved
            ? "What you committed before the error was kept. The rest was undone."
            : "Nothing was changed."}{" "}
          {line !== undefined && position !== undefined && (
            <button
              type="button"
              onClick={() => onLocate(from + position - 1)}
              className="font-medium text-primary underline underline-offset-4"
            >
              Go to line {firstLine + line - 1}
            </button>
          )}
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-3 duration-300 animate-in fade-in-0">
      {result.wasUndone && (
        <Notice tone="negative">
          You started a transaction but did not end it, so it was rolled back.
          Run it together with COMMIT to keep the change.
        </Notice>
      )}
      {result.statements.length === 0 && (
        <p className="text-muted-foreground">There was nothing to run.</p>
      )}
      {result.statements.map((statement, index) => (
        <ResultTable key={index} {...statement} />
      ))}
      <p className="text-sm text-muted-foreground">
        Took {result.durationMs} ms
      </p>
    </div>
  );
};

export const PracticeTab = () => {
  const practice = usePractice();
  if (practice.status !== "ready") {
    return (
      <Start
        isLoading={practice.status === "loading"}
        notice={practice.status === "off" ? practice.notice : undefined}
      />
    );
  }
  const { connection, owner, hasChanges, isPageStale } = practice;
  return (
    <>
      <div className="sticky top-0 z-10 flex min-h-[3.75rem] flex-wrap items-center justify-between gap-x-3 border-b border-border bg-card px-5 py-2.5">
        <p className="text-sm text-muted-foreground">
          Your copy. A refresh wipes your changes.
        </p>
        <div className="-mx-2 flex gap-1">
          <DropButton
            label="Fetch real data"
            hasChanges={hasChanges}
            onClick={fetchRealData}
          />
          <DropButton
            label="Stop practising"
            hasChanges={hasChanges}
            onClick={stopPractice}
          />
        </div>
      </div>
      {isPageStale && (
        <div className="px-5 pt-4">
          <Notice tone="negative">
            The page could not read your copy, for example because a row it
            needs is gone. It shows what it had before.
          </Notice>
        </div>
      )}
      <PracticeWorkspace connection={connection} owner={owner} />
    </>
  );
};
