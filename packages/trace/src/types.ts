export type ParamValue = string | number | boolean | null;

export interface QueryParam {
  name: string;
  value: ParamValue;
  hidden?: true;
}

interface Timing {
  startMs: number;
  durationMs: number;
  error?: string;
}

export interface QuerySpan extends Timing {
  kind: "query";
  sql: string;
  params: QueryParam[];
  rows: number | null;
}

export interface CallSpan extends Timing {
  kind: "call";
  name: string;
  children: Span[];
}

export type Span = CallSpan | QuerySpan;

/** An action is something the person did. A page is what loading a page needed. */
export type TraceKind = "action" | "page";
