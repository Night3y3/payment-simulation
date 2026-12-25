import type { Cell, StatementResult } from "@repo/practice/types";
import { useState } from "react";

const ROWS_SHOWN = 200;
// Longer than a uuid, so ids always show in full
const LONGEST_CELL = 40;

const CHANGES: Record<string, string> = {
  INSERT: "added",
  UPDATE: "changed",
  DELETE: "removed",
  MERGE: "changed",
};
const STEPS: Record<string, string> = {
  BEGIN: "Transaction started",
  COMMIT: "Transaction saved",
  ROLLBACK: "Transaction undone",
};

const countRows = (count: number) => `${count} ${count === 1 ? "row" : "rows"}`;

export const summarize = ({ command, columns, rowCount }: StatementResult) => {
  const change = CHANGES[command];
  if (change) return `${countRows(rowCount)} ${change}`;
  if (columns.length) return countRows(rowCount);
  return STEPS[command] ?? `${command} done`;
};

const CellBox = ({ cell }: { cell: Cell }) => {
  const [isOpen, setIsOpen] = useState(false);
  const text = String(cell);
  const isLong = text.length > LONGEST_CELL;
  return (
    <td
      className={`px-3 py-1.5 align-top font-mono text-[0.8125rem] ${isOpen ? "min-w-[24rem] break-all" : "whitespace-nowrap"} ${typeof cell === "number" ? "text-right" : ""}`}
    >
      {cell === null && <span className="text-muted-foreground">NULL</span>}
      {cell !== null && !isLong && text}
      {isLong && (
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
          className="text-left"
        >
          {isOpen ? text : `${text.slice(0, LONGEST_CELL)}…`}
        </button>
      )}
    </td>
  );
};

export const ResultTable = (result: StatementResult) => {
  const { columns, rows } = result;
  return (
    <section className={columns.length ? "py-1.5" : ""}>
      <h4 className="font-semibold">{summarize(result)}</h4>
      {columns.length > 0 && (
        <div
          tabIndex={0}
          role="region"
          aria-label={summarize(result)}
          className="mt-2 max-h-[50dvh] overflow-auto rounded-xl border border-border/70"
        >
          <table className="w-full border-collapse text-left text-sm">
            <thead className="sticky top-0 bg-background">
              <tr>
                {columns.map((column, index) => (
                  <th
                    key={index}
                    scope="col"
                    className="whitespace-nowrap px-3 py-2 font-semibold"
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.slice(0, ROWS_SHOWN).map((row, rowIndex) => (
                <tr
                  key={rowIndex}
                  className="transition-colors hover:bg-accent/40"
                >
                  {row.map((cell, index) => (
                    <CellBox key={index} cell={cell} />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length > ROWS_SHOWN && (
        <p className="mt-2 text-sm text-muted-foreground">
          Showing the first {ROWS_SHOWN} rows.
        </p>
      )}
    </section>
  );
};
