import type { Cell, StatementResult } from "../types";

type Table = Pick<StatementResult, "columns" | "rows">;

const NUMBER = /^-?\d{1,15}(\.\d+)?$/;
const MIDNIGHT = /^(\d{4}-\d{2}-\d{2})[ T]00:00(:00(\.0+)?)?(Z|\+00)?$/;
const DATE_TIME =
  /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2}(\.\d+)?)(Z|\+00)?$/;

/** The same value in one spelling: 5, "5" and "5.00", or a day with and without its time */
const normalize = (cell: Cell) => {
  if (cell === null) return null;
  const text = String(cell).trim();
  if (NUMBER.test(text)) return String(Number(Number(text).toFixed(6)));
  return text.replace(MIDNIGHT, "$1").replace(DATE_TIME, "$1 $2");
};

const keysOf = (rows: Cell[][], columns: number[]) =>
  rows.map((row) =>
    JSON.stringify(columns.map((column) => normalize(row[column] ?? null))),
  );

const isSame = (left: string[], right: string[]) =>
  left.length === right.length &&
  left.every((value, index) => value === right[index]);

const hasSameRows = (left: string[], right: string[]) =>
  isSame(left.toSorted(), right.toSorted());

/** Every way to pick one candidate per column without using one twice */
const arrange = (candidates: number[][]): number[][] =>
  candidates.reduce<number[][]>(
    (picked, options) =>
      picked.flatMap((columns) =>
        options
          .filter((option) => !columns.includes(option))
          .map((option) => [...columns, option]),
      ),
    [[]],
  );

const count = (amount: number, noun: string) =>
  `${amount} ${noun}${amount === 1 ? "" : "s"}`;

/** Says what is wrong with an answer without giving the right one. Empty when it is right */
export const compareTables = (
  answer: Table,
  expected: Table,
  orderBy?: string,
): string[] => {
  const width = expected.columns.length;
  if (answer.columns.length !== width) {
    return [
      `You returned ${count(answer.columns.length, "column")}, ${width} ${width === 1 ? "was" : "were"} expected.`,
    ];
  }
  const height = expected.rows.length;
  if (answer.rows.length !== height) {
    return [
      `You returned ${count(answer.rows.length, "row")}, ${height} ${height === 1 ? "was" : "were"} expected.`,
    ];
  }

  const positions = expected.columns.map((_, index) => index);
  const candidates = positions.map((position) => {
    const values = keysOf(expected.rows, [position]);
    return positions.filter((candidate) =>
      hasSameRows(keysOf(answer.rows, [candidate]), values),
    );
  });
  const missing = expected.columns.filter(
    (_, index) => !candidates[index]?.length,
  );
  if (missing.length) {
    return missing.map(
      (column) => `None of your columns has the right values for "${column}".`,
    );
  }

  const expectedRows = keysOf(expected.rows, positions);
  const matches = arrange(candidates).filter((columns) =>
    hasSameRows(keysOf(answer.rows, columns), expectedRows),
  );
  if (!matches.length) {
    return ["The right values are there, but not together in the right rows."];
  }

  const sortColumn = expected.columns.indexOf(orderBy ?? "");
  if (sortColumn < 0) return [];
  const isSorted = matches.some((columns) =>
    isSame(
      keysOf(answer.rows, [columns[sortColumn] ?? sortColumn]),
      keysOf(expected.rows, [sortColumn]),
    ),
  );
  return isSorted ? [] : ["The rows are right, but their order is not."];
};
