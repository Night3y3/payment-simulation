import { setOpenTab, tabId } from "./panel-state";

export interface Draft {
  text: string;
  /** Where the part to select starts. Run runs only what is selected */
  selectFrom?: number;
}

type Listener = (draft: Draft) => void;

const listeners = new Set<Listener>();

// Kept outside the editor, so switching tabs does not lose what was written
let draft: Draft | undefined;
let lastAdded: string | undefined;

export const getDraft = () => draft;

/** Remembers what was typed, without telling the editor it came from */
export const keepDraft = (text: string) => {
  draft = { text };
};

/** Replaces what the editor holds, or will hold once it opens */
export const setDraft = (next: Draft) => {
  draft = next;
  for (const listener of listeners) listener(next);
};

/** Puts a query below what was written, in place of the one that was added before */
export const addToDraft = (sql: string) => {
  const written = draft?.text.trim() ?? "";
  const kept =
    lastAdded && written.endsWith(lastAdded)
      ? written.slice(0, -lastAdded.length).trimEnd()
      : written;
  lastAdded = sql;
  if (!kept) return setDraft({ text: sql });
  const before = `${kept}\n\n`;
  setDraft({ text: before + sql, selectFrom: before.length });
};

export const onNewDraft = (listener: Listener) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const tryInPractice = (sql: string) => {
  addToDraft(sql);
  setOpenTab("practice");
  requestAnimationFrame(() =>
    document.getElementById(tabId("practice"))?.focus(),
  );
};
