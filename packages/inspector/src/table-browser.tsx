import type { Column, Table } from "@repo/practice/types";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@repo/ui/components/collapsible";
import { Button } from "@repo/ui/components/button";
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
    className="divide-y divide-border border-y border-border"
  >
    {table.columns.map((column) => (
      <li key={column.name} className="py-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="break-all font-mono text-[0.8125rem] font-semibold">
            {column.name}
          </span>
          <span className="break-words font-mono text-[0.8125rem] text-muted-foreground">
            {column.type}
          </span>
        </div>
        {describeColumn(column).map((note) => (
          <p key={note} className="text-sm text-muted-foreground">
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
    <Collapsible open={isOpen} onOpenChange={onToggle}>
      <CollapsibleTrigger className="group transition-colors flex w-full items-start gap-3 px-5 py-2.5 text-left hover:bg-accent/60">
        <Chevron />
        <span className="min-w-0">
          <span className="block break-words font-semibold">{table.name}</span>{" "}
          <span className="block text-sm text-muted-foreground">
            {TABLE_PURPOSES[table.name]}
          </span>
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="pb-4 pl-10 pr-5">
          <Columns table={table} />
          <Button
            variant="link"
            size="sm"
            onClick={() => onPick(rowsQuery(table))}
            className="-ml-2 mt-2"
          >
            See rows
          </Button>
        </div>
      </CollapsibleContent>
    </Collapsible>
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
    <Collapsible asChild open={isOpen} onOpenChange={setIsOpen}>
      <section className="border-y border-border/70">
        <h3>
          <CollapsibleTrigger className="group transition-colors flex w-full items-start gap-3 px-5 py-3 text-left hover:bg-accent/60">
            <Chevron />
            <span className="font-semibold">Tables</span>{" "}
            <span className="text-muted-foreground">{tables.length}</span>
          </CollapsibleTrigger>
        </h3>
        <CollapsibleContent>
          <div className="space-y-4 pb-4">
            <p className="px-5 text-sm text-muted-foreground">
              Money is in paise. 100 paise is 1 rupee.
            </p>
            {GROUPS.map(({ schema, label }) => (
              <div key={schema}>
                <h4 className="px-5 pb-1 text-sm font-semibold text-muted-foreground">
                  {label}
                </h4>
                <ul className="divide-y divide-border border-y border-border">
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
        </CollapsibleContent>
      </section>
    </Collapsible>
  );
};
