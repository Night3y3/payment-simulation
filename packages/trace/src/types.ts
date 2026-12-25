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
  /** Set when the call reached another service, whose trace names it as its parent */
  id?: string;
  name: string;
  about?: string;
  children: Span[];
}

export type Span = CallSpan | QuerySpan;

/**
 * An action is something the person did, and a page is what loading a page needed.
 * A request came from another service. Background work started by itself.
 */
export type TraceKind = "action" | "page" | "request" | "background";
