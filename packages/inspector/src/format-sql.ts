import { paramIndex, tokenize, toLiteral } from "@repo/trace/sql";
import type { QueryParam } from "@repo/trace/types";

export interface SqlPart {
  text: string;
  isKeyword?: true;
  /** Position of the value this part stands for */
  param?: number;
}

const CLAUSES = new Set([
  "from",
  "where",
  "set",
  "values",
  "returning",
  "limit",
  "offset",
  "order",
  "group",
  "inner",
  "left",
  "for",
]);
const CONDITIONS = new Set(["and", "or"]);
const KEYWORD = /^[a-z]+$/;
const INDENT = "  ";

const isClause = (token: string, next: string | undefined) =>
  CLAUSES.has(token) || (token === "on" && next === "conflict");

/** Splits a query into parts, with each clause on its own line */
export const formatSql = (sql: string): SqlPart[] => {
  const tokens = tokenize(sql);
  const parts: SqlPart[] = [];
  const brackets: ("subquery" | "group")[] = [];
  let clause = "";

  const breakLine = (extra = 0) => {
    const depth = brackets.filter((kind) => kind === "subquery").length;
    const previous = parts.at(-1);
    if (previous && !previous.text.trim()) parts.pop();
    parts.push({ text: `\n${INDENT.repeat(depth + extra)}` });
  };
  const nextWord = (index: number) =>
    tokens.slice(index + 1).find((token) => token.trim());

  tokens.forEach((token, index) => {
    if (!token.trim() && !parts.at(-1)?.text.trim()) return;
    const param = paramIndex(token);
    if (param !== undefined) {
      parts.push({ text: token, param });
      return;
    }
    if (token === "(") {
      const isSubquery = nextWord(index) === "select";
      brackets.push(isSubquery ? "subquery" : "group");
      parts.push({ text: token });
      if (isSubquery) breakLine();
      return;
    }
    if (token === ")") {
      if (brackets.pop() === "subquery") breakLine();
      parts.push({ text: token });
      return;
    }
    if (isClause(token, nextWord(index))) {
      if (parts.length) breakLine();
      clause = token;
    }
    if (CONDITIONS.has(token)) breakLine(1);
    parts.push(
      KEYWORD.test(token) ? { text: token, isKeyword: true } : { text: token },
    );
    if (token === "," && clause === "set" && !brackets.length) breakLine(2);
  });
  return parts;
};

export const fillParams = (parts: SqlPart[], params: QueryParam[]) =>
  parts.map((part) => {
    const param = part.param === undefined ? undefined : params[part.param];
    return param ? { ...part, text: toLiteral(param.value) } : part;
  });

export const toText = (parts: SqlPart[]) =>
  parts.map(({ text }) => text).join("");
