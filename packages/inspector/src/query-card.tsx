import { formatPaise } from "@repo/shared/money";
import { Button } from "@repo/ui/components/button";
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
  <Button
    variant="link"
    size="sm"
    onClick={onClick}
    className="-my-1 px-2 text-sm"
  >
    {label}
  </Button>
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
          className={`rounded px-0.5 transition-colors ${param === active ? "bg-primary text-primary-foreground" : "bg-accent text-primary"}`}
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
          <span className="ml-2 text-sm font-normal text-muted-foreground">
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
      <pre className="mt-1.5 whitespace-pre-wrap break-words rounded-xl border border-border/70 bg-background px-3.5 py-3 font-mono text-[0.8125rem] leading-relaxed">
        <code>{parts.map(renderPart)}</code>
      </pre>
      {error && <p className="mt-1.5 text-destructive">{error}</p>}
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
                  className={`transition-colors ${index === active ? "bg-accent" : ""}`}
                >
                  <td className="w-10 py-1 pl-3 font-mono text-primary">
                    ${index + 1}
                  </td>
                  <th scope="row" className="py-1 pr-3 font-medium">
                    {name}
                  </th>
                  <td className="break-all py-1 pr-3 text-right font-mono">
                    {hidden ? (
                      <span className="font-sans text-muted-foreground">
                        hidden
                      </span>
                    ) : (
                      String(value)
                    )}
                    {meaning && (
                      <span className="ml-2 font-sans text-muted-foreground">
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
