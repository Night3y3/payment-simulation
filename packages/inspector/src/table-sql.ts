import type { Table } from "@repo/practice/types";

const ROWS_SHOWN = 20;

export const quoteTable = ({ schema, name }: Table) =>
  schema === "public" ? `"${name}"` : `${schema}."${name}"`;

/** Random ids say nothing about age, so those tables sort by when a row was added */
const newestFirst = ({ columns }: Table) => {
  const key = columns.find(({ isKey }) => isKey);
  return key?.type === "uuid" ? "createdAt" : key?.name;
};

export const rowsQuery = (table: Table) => {
  const column = newestFirst(table);
  const order = column ? ` ORDER BY "${column}" DESC` : "";
  return `SELECT * FROM ${quoteTable(table)}${order} LIMIT ${ROWS_SHOWN};`;
};
