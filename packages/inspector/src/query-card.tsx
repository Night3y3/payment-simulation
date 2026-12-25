import { formatPaise } from "@repo/shared/money";
import type { QueryParam, QuerySpan } from "@repo/trace/types";
import { useMemo, useState } from "react";
import { MONEY_COLUMNS } from "./columns";
import { describeQuery, describeRows } from "./describe-query";
import { tryInPractice } from "./draft";
import { fillParams, formatSql, type SqlPart, toText } from "./format-sql";

export type SqlView = "skeleton" | "actual";

const COPIED_MS = 1_500;

const explain = ({ name, value }: QueryParam) =>
  MONEY_COLUMNS.has(name) && typeof value === "number"
    ? formatPaise(value)
    : undefined;

const CardButton = ({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    className="-my-1 whitespace-nowrap rounded px-2 py-1 text-sm font-medium text-accent hover:bg-accent-soft"
  >
    {label}
  </button>
);

const CopyButton = ({ text }: { text: string }) => {
  const [label, setLabel] = useState("Copy");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setLabel("Copied");
    } catch {
      setLabel("Could not copy");
    }
    window.setTimeout(() => setLabel("Copy"), COPIED_MS);
  };
  return <CardButton label={label} onClick={copy} />;
};

interface QueryCardProps {
  query: QuerySpan;
  view: SqlView;
}

export const QueryCard = ({ query, view }: QueryCardProps) => {
  const { sql, params, durationMs, error } = query;
  const [active, setActive] = useState<number>();
  const { skeleton, actual } = useMemo(() => {
    const skeleton = formatSql(sql);
    return { skeleton, actual: fillParams(skeleton, params) };
  }, [sql, params]);
  const parts = view === "actual" ? actual : skeleton;
  const rows = describeRows(query);

  const point = (param: number | undefined) => ({
    onMouseEnter: () => setActive(param),
    onMouseLeave: () => setActive(undefined),
  });
  const renderPart = ({ text, isKeyword, param }: SqlPart, index: number) => {
    if (param !== undefined) {
      return (
        <mark
          key={index}
          {...point(param)}
          className={`rounded-sm px-0.5 ${param === active ? "bg-accent text-surface" : "bg-accent-soft text-accent"}`}
        >
          {text}
        </mark>
      );
    }
    return isKeyword ? (
      <span key={index} className="font-semibold">
        {text}
      </span>
    ) : (
      text
    );
  };

  return (
    <article aria-label={describeQuery(sql)}>
      <div className="flex items-baseline justify-between gap-3">
        <h4 className="font-semibold">
          {describeQuery(sql)}
          <span className="ml-2 text-sm font-normal text-muted">
            {[rows, `${durationMs} ms`].filter(Boolean).join(", ")}
          </span>
        </h4>
        <div className="flex shrink-0">
          <CopyButton text={toText(parts)} />
          <CardButton
            label="Try it"
            onClick={() => tryInPractice(`${toText(actual)};`)}
          />
        </div>
      </div>
      <pre className="mt-1.5 whitespace-pre-wrap break-words rounded border border-line bg-paper px-3 py-2.5 font-mono text-[0.8125rem] leading-relaxed">
        <code>{parts.map(renderPart)}</code>
      </pre>
      {error && <p className="mt-1.5 text-negative">{error}</p>}
      {params.length > 0 && (
        <table className="mt-2 w-full text-left text-sm">
          <caption className="sr-only">Values in this query</caption>
          <tbody>
            {params.map((param, index) => {
              const { name, value, hidden } = param;
              const meaning = explain(param);
              return (
                <tr
                  key={index}
                  {...point(index)}
                  className={index === active ? "bg-accent-soft" : ""}
                >
                  <td className="w-10 py-1 pl-3 font-mono text-accent">
                    ${index + 1}
                  </td>
                  <th scope="row" className="py-1 pr-3 font-medium">
                    {name}
                  </th>
                  <td className="break-all py-1 pr-3 text-right font-mono">
                    {hidden ? (
                      <span className="font-sans text-muted">hidden</span>
                    ) : (
                      String(value)
                    )}
                    {meaning && (
                      <span className="ml-2 font-sans text-muted">
                        {meaning}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </article>
  );
};
