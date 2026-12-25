import type { Column, Table } from "@repo/practice/types";
import { useState } from "react";
import { Chevron } from "./chevron";
import { MONEY_COLUMNS } from "./columns";
import { TABLE_PURPOSES } from "./table-purposes";
import { rowsQuery } from "./table-sql";

const GROUPS = [
  { schema: "public", label: "App" },
  { schema: "bank", label: "Bank" },
];

const describeColumn = ({ name, isKey, references, values }: Column) =>
  [
    isKey && "Primary key",
    references && `Links to ${references}`,
    MONEY_COLUMNS.has(name) && "In paise",
    values && `One of ${values.join(", ")}`,
  ].filter((note) => typeof note === "string");

const Columns = ({ table }: { table: Table }) => (
  <ul
    aria-label={`Columns of ${table.name}`}
    className="divide-y divide-line border-y border-line"
  >
    {table.columns.map((column) => (
      <li key={column.name} className="py-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="break-all font-mono text-[0.8125rem] font-semibold">
            {column.name}
          </span>
          <span className="break-words font-mono text-[0.8125rem] text-muted">
            {column.type}
          </span>
        </div>
        {describeColumn(column).map((note) => (
          <p key={note} className="text-sm text-muted">
            {note}
          </p>
        ))}
      </li>
    ))}
  </ul>
);

interface TableItemProps {
  table: Table;
  isOpen: boolean;
  onToggle: () => void;
  onPick: (sql: string) => void;
}

const TableItem = ({ table, isOpen, onToggle, onPick }: TableItemProps) => (
  <li>
    <button
      type="button"
      aria-expanded={isOpen}
      onClick={onToggle}
      className="flex w-full items-start gap-3 px-5 py-2.5 text-left hover:bg-accent-soft/60"
    >
      <Chevron isOpen={isOpen} />
      <span className="min-w-0">
        <span className="block break-words font-semibold">{table.name}</span>{" "}
        <span className="block text-sm text-muted">
          {TABLE_PURPOSES[table.name]}
        </span>
      </span>
    </button>
    {isOpen && (
      <div className="pb-4 pl-10 pr-5">
        <Columns table={table} />
        <button
          type="button"
          onClick={() => onPick(rowsQuery(table))}
          className="-ml-2 mt-2 rounded px-2 py-1 font-medium text-accent hover:bg-accent-soft"
        >
          See rows
        </button>
      </div>
    )}
  </li>
);

interface TableBrowserProps {
  tables: Table[];
  onPick: (sql: string) => void;
}

export const TableBrowser = ({ tables, onPick }: TableBrowserProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [openTable, setOpenTable] = useState<string>();
  return (
    <section className="border-y border-line">
      <h3>
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
          className="flex w-full items-start gap-3 px-5 py-3 text-left hover:bg-accent-soft/60"
        >
          <Chevron isOpen={isOpen} />
          <span className="font-semibold">Tables</span>{" "}
          <span className="text-muted">{tables.length}</span>
        </button>
      </h3>
      {isOpen && (
        <div className="space-y-4 pb-4">
          <p className="px-5 text-sm text-muted">
            Money is in paise. 100 paise is 1 rupee.
          </p>
          {GROUPS.map(({ schema, label }) => (
            <div key={schema}>
              <h4 className="px-5 pb-1 text-sm font-semibold text-muted">
                {label}
              </h4>
              <ul className="divide-y divide-line border-y border-line">
                {tables
                  .filter((table) => table.schema === schema)
                  .map((table) => (
                    <TableItem
                      key={table.name}
                      table={table}
                      isOpen={table.name === openTable}
                      onToggle={() =>
                        setOpenTable(
                          table.name === openTable ? undefined : table.name,
                        )
                      }
                      onPick={onPick}
                    />
                  ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
