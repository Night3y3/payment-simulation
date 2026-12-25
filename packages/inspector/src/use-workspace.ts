import type { Connection } from "@repo/practice/connect";
import type { Attempt, Mission } from "@repo/practice/missions";
import { useState } from "react";

export interface Outcome extends Attempt {
  /** Where the SQL starts in the editor, which matters when only a part ran */
  from: number;
  firstLine: number;
}

export interface MissionProgress {
  mission: Mission;
  hintsShown: number;
  isAnswerShown: boolean;
  isSolved: boolean;
  feedback: string[];
}

export interface Workspace {
  outcome?: Outcome;
  progress?: MissionProgress;
}

const workspaces = new WeakMap<Connection, Workspace>();

/** Lasts as long as the practice copy, also while the panel shows another tab or is closed */
export const useWorkspace = (connection: Connection) => {
  const [workspace, setWorkspace] = useState(
    () => workspaces.get(connection) ?? {},
  );
  const update = (change: Partial<Workspace>) => {
    const next = { ...workspaces.get(connection), ...change };
    workspaces.set(connection, next);
    setWorkspace(next);
  };
  return [workspace, update] as const;
};
