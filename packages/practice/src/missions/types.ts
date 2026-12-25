import type { Owner, RunResult } from "../types";

export type Level = "Read" | "Report" | "Move money" | "Fix an incident";

/** Runs SQL on the practice copy. Gives nothing back if the copy is gone */
export type Run = (sql: string) => Promise<RunResult | undefined>;

/** What the learner ran last */
export interface Attempt {
  sql: string;
  result: RunResult;
}

export interface Expectation {
  /** A SQL expression that is true when this part is right */
  isMet: string;
  /** Shown when it is not */
  feedback: string;
}

export type Check =
  | {
      kind: "answer";
      /** The solution's column that decides the row order, when order is part of the task */
      orderBy?: string;
    }
  | {
      kind: "change";
      expect: (ownerId: number) => Expectation[];
      /** Tries the learner's last run twice on fresh data, and the second time may change nothing */
      isRepeated?: boolean;
    };

export interface Mission {
  id: string;
  app: Owner["app"];
  level: Level;
  title: string;
  story: string;
  concept: string;
  tables: string[];
  hints: string[];
  /** Adds the scenario to a clean copy. Only `startMission` runs it, after a reset */
  setup?: (ownerId: number) => string;
  solution: (ownerId: number) => string;
  check: Check;
}

export interface MissionResult {
  passed: boolean;
  feedback: string[];
}
