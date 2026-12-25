import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
} from "@codemirror/autocomplete";
import { PostgreSQL, sql } from "@codemirror/lang-sql";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { EditorSelection, type EditorState, Prec } from "@codemirror/state";
import { EditorView, keymap, placeholder } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { minimalSetup } from "codemirror";
import { type Ref, useEffect, useImperativeHandle, useRef } from "react";
import type { Draft } from "./draft";

export interface SqlEditorHandle {
  /** The selected text, or everything when nothing is selected */
  getSql: () => { text: string; from: number; firstLine: number };
  setDraft: (draft: Draft) => void;
  select: (position: number) => void;
}

interface SqlEditorProps {
  ref: Ref<SqlEditorHandle>;
  initialDraft: Draft;
  tables: Record<string, string[]>;
  onChange: (text: string) => void;
  onRun: () => void;
}

const highlight = HighlightStyle.define([
  { tag: tags.keyword, color: "rgb(var(--primary))", fontWeight: "600" },
  {
    tag: tags.string,
    color: "rgb(var(--positive))",
  },
  // Names in double quotes are not text
  { tag: tags.special(tags.string), color: "rgb(var(--foreground))" },
  {
    tag: [tags.number, tags.bool, tags.null],
    color: "rgb(var(--destructive))",
  },
  {
    tag: tags.comment,
    color: "rgb(var(--muted-foreground))",
    fontStyle: "italic",
  },
]);

const theme = EditorView.theme({
  "&": { fontSize: "0.875rem", maxHeight: "40dvh" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "inherit", lineHeight: "1.6" },
  ".cm-content": { minHeight: "7.5rem", padding: "0.75rem 0" },
  ".cm-line": { padding: "0 0.875rem" },
  ".cm-cursor": { borderLeftColor: "rgb(var(--foreground))" },
  "& .cm-selectionLayer .cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground":
    { background: "rgb(var(--primary) / 0.25)" },
  ".cm-tooltip": {
    border: "1px solid rgb(var(--border))",
    borderRadius: "0.75rem",
    backgroundColor: "rgb(var(--card))",
    overflow: "hidden",
  },
  ".cm-tooltip.cm-tooltip-autocomplete > ul > li": {
    padding: "0.25rem 0.75rem",
  },
  ".cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]": {
    backgroundColor: "rgb(var(--primary))",
    color: "rgb(var(--card))",
  },
  ".cm-placeholder": { color: "rgb(var(--muted-foreground))" },
});

const readSql = ({ doc, selection }: EditorState) => {
  const { from, to } = selection.main;
  const selected = doc.sliceString(from, to);
  return selected.trim()
    ? { text: selected, from, firstLine: doc.lineAt(from).number }
    : { text: doc.toString(), from: 0, firstLine: 1 };
};

const selectionOf = ({ text, selectFrom = text.length }: Draft) =>
  EditorSelection.single(selectFrom, text.length);

const hasTouch = () => window.matchMedia("(pointer: coarse)").matches;

export const SqlEditor = ({
  ref,
  initialDraft,
  tables,
  onChange,
  onRun,
}: SqlEditorProps) => {
  const parent = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>(null);
  const latest = useRef({ initialDraft, onChange, onRun });
  useEffect(() => {
    latest.current = { initialDraft, onChange, onRun };
  });

  useEffect(() => {
    if (!parent.current) return;
    const runKey = {
      key: "Mod-Enter",
      run: () => {
        latest.current.onRun();
        return true;
      },
    };
    const editor = new EditorView({
      parent: parent.current,
      doc: latest.current.initialDraft.text,
      selection: selectionOf(latest.current.initialDraft),
      extensions: [
        Prec.highest(keymap.of([runKey])),
        minimalSetup,
        closeBrackets(),
        autocompletion({ icons: false }),
        keymap.of([...closeBracketsKeymap, ...completionKeymap]),
        sql({ dialect: PostgreSQL, schema: tables, upperCaseKeywords: true }),
        syntaxHighlighting(highlight),
        theme,
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ "aria-label": "SQL" }),
        placeholder("Write your SQL here"),
        EditorView.updateListener.of(({ docChanged, state }) => {
          if (docChanged) latest.current.onChange(state.doc.toString());
        }),
      ],
    });
    view.current = editor;
    // The button that opened the editor is gone, so nothing has the focus
    if (document.activeElement === document.body && !hasTouch()) editor.focus();
    return () => editor.destroy();
  }, [tables]);

  useImperativeHandle(ref, () => ({
    getSql: () =>
      view.current
        ? readSql(view.current.state)
        : { text: "", from: 0, firstLine: 1 },
    setDraft: (draft) => {
      const editor = view.current;
      editor?.dispatch({
        changes: { from: 0, to: editor.state.doc.length, insert: draft.text },
        selection: selectionOf(draft),
        scrollIntoView: true,
      });
      if (draft.text) editor?.focus();
    },
    select: (position) => {
      const editor = view.current;
      editor?.dispatch({
        selection: { anchor: Math.min(position, editor.state.doc.length) },
        scrollIntoView: true,
      });
      editor?.focus();
    },
  }));

  return <div ref={parent} className="scroll-mt-28 font-mono" />;
};
