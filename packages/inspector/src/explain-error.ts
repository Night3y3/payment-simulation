import type { SqlError, Table } from "@repo/practice/types";

const MISSING = /^(?:relation|column) "?([^"]+)"? does not exist/;

const quoteTable = ({ schema, name }: Table) =>
  schema === "public" ? `"${name}"` : `${schema}."${name}"`;

/** The most common slip here: Postgres reads names without quotes as lower case */
const suggestName = (message: string, tables: Table[]) => {
  const missing = MISSING.exec(message)?.[1]?.split(".").at(-1)?.toLowerCase();
  if (!missing) return undefined;
  const table = tables.find(({ name }) => name.toLowerCase() === missing);
  if (table) return quoteTable(table);
  const column = tables
    .flatMap(({ columns }) => columns)
    .find(({ name }) => name.toLowerCase() === missing);
  return column && `"${column.name}"`;
};

export const explainError = (
  { message, hint, position }: SqlError,
  sql: string,
  tables: Table[],
) => {
  const name = suggestName(message, tables);
  return {
    message,
    advice: name
      ? `Write ${name}, with the double quotes. Without them, Postgres reads names as lower case.`
      : hint,
    line:
      position === undefined
        ? undefined
        : sql.slice(0, position - 1).split("\n").length,
  };
};
