import type { ParamValue, QueryParam } from "./types";

const TOKEN =
  /"(?:[^"]|"")*"|'(?:[^']|'')*'|\$\d+|[a-z_]\w*|\d+(?:\.\d+)?|\s+|[^\s]/gi;
const SECRET_NAME = /password|session/i;
const BCRYPT_HASH = /^\$2[aby]\$/;
const OPERATORS = new Set(["=", "<", ">", "!", "+", "-", "*", "/", "(", ","]);
const LIST_WORDS = new Set(["in", "like", "ilike", "any"]);
const COUNT_WORDS = new Set(["limit", "offset"]);

export const HIDDEN_VALUE = "[hidden]";

export const tokenize = (sql: string) => sql.match(TOKEN) ?? [];

export const paramIndex = (token: string) =>
  /^\$\d+$/.test(token) ? Number(token.slice(1)) - 1 : undefined;

const isIdentifier = (token: string | undefined) =>
  token?.startsWith('"') ?? false;
const unquote = (identifier: string) =>
  identifier.slice(1, -1).replaceAll('""', '"');

const insertedNames = (tokens: string[]) => {
  const names = new Map<number, string>();
  const valuesAt = tokens.indexOf("values");
  if (tokens[0] !== "insert" || valuesAt < 0) return names;
  const columns = tokens
    .slice(tokens.indexOf("("), valuesAt)
    .filter(isIdentifier)
    .map(unquote);
  let depth = 0;
  let column = 0;
  for (const token of tokens.slice(valuesAt + 1)) {
    if (token === "(" && depth++ === 0) column = 0;
    else if (token === ")") depth--;
    else if (token === "," && depth === 1) column++;
    else if (depth === 0 && token !== ",") break;
    const index = paramIndex(token);
    if (index !== undefined) names.set(index, columns[column] ?? "value");
  }
  return names;
};

const comparedName = (tokens: string[], position: number) => {
  for (let index = position - 1; index >= 0; index--) {
    const token = tokens[index] ?? "";
    if (isIdentifier(token)) return unquote(token);
    if (COUNT_WORDS.has(token)) return token;
    const isBetween =
      OPERATORS.has(token) ||
      LIST_WORDS.has(token) ||
      paramIndex(token) !== undefined;
    if (!isBetween) break;
  }
  return "value";
};

export const nameParams = (sql: string) => {
  const tokens = tokenize(sql).filter((token) => token.trim());
  const names = insertedNames(tokens);
  tokens.forEach((token, position) => {
    const index = paramIndex(token);
    if (index !== undefined && !names.has(index)) {
      names.set(index, comparedName(tokens, position));
    }
  });
  return names;
};

const toValue = (value: unknown): ParamValue => {
  if (value === null || value === undefined) return null;
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (value instanceof Date) return value.toISOString();
  return typeof value === "string" ? value : JSON.stringify(value);
};

export const describeParams = (
  sql: string,
  params: readonly unknown[],
): QueryParam[] => {
  const names = nameParams(sql);
  return params.map((param, index) => {
    const name = names.get(index) ?? "value";
    const value = toValue(param);
    const isSecret =
      SECRET_NAME.test(name) ||
      (typeof value === "string" && BCRYPT_HASH.test(value));
    return isSecret
      ? { name, value: HIDDEN_VALUE, hidden: true }
      : { name, value };
  });
};

export const toLiteral = (value: ParamValue) =>
  typeof value === "string"
    ? `'${value.replaceAll("'", "''")}'`
    : String(value);
