import type { StatementResult } from "@repo/practice/types";

const ROWS_SHOWN = 200;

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
          className="mt-2 max-h-[50dvh] overflow-auto border border-line"
        >
          <table className="w-full border-collapse text-left text-sm">
            <thead className="sticky top-0 bg-paper">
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
            <tbody className="divide-y divide-line">
              {rows.slice(0, ROWS_SHOWN).map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, index) => (
                    <td
                      key={index}
                      className={`max-w-[18rem] truncate whitespace-nowrap px-3 py-1.5 font-mono text-[0.8125rem] ${typeof cell === "number" ? "text-right" : ""}`}
                      title={cell === null ? undefined : String(cell)}
                    >
                      {cell === null ? (
                        <span className="text-muted">NULL</span>
                      ) : (
                        String(cell)
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length > ROWS_SHOWN && (
        <p className="mt-2 text-sm text-muted">
          Showing the first {ROWS_SHOWN} rows.
        </p>
      )}
    </section>
  );
};
