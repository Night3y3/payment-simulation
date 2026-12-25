import { setOpenTab, tabId } from "./panel-state";

type Listener = (sql: string) => void;

const listeners = new Set<Listener>();

// Kept outside the editor, so switching tabs does not lose what was written
let draft: string | undefined;

export const getDraft = () => draft;

/** Remembers what was typed, without telling the editor it came from */
export const keepDraft = (sql: string) => {
  draft = sql;
};

/** Replaces what the editor holds, or will hold once it opens */
export const setDraft = (sql: string) => {
  draft = sql;
  for (const listener of listeners) listener(sql);
};

export const onNewDraft = (listener: Listener) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const tryInPractice = (sql: string) => {
  setDraft(sql);
  setOpenTab("practice");
  requestAnimationFrame(() =>
    document.getElementById(tabId("practice"))?.focus(),
  );
};
