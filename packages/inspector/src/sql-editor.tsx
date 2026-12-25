import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import { PostgreSQL, sql } from "@codemirror/lang-sql";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { type EditorState, Prec } from "@codemirror/state";
import { EditorView, keymap, placeholder } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { minimalSetup } from "codemirror";
import { type Ref, useEffect, useImperativeHandle, useRef } from "react";

export interface SqlEditorHandle {
  /** The selected text, or everything when nothing is selected */
  getSql: () => { text: string; from: number };
  setSql: (text: string) => void;
  select: (position: number) => void;
}

interface SqlEditorProps {
  ref: Ref<SqlEditorHandle>;
  initialSql: string;
  tables: Record<string, string[]>;
  onChange: (text: string) => void;
  onRun: () => void;
}

const highlight = HighlightStyle.define([
  { tag: tags.keyword, color: "rgb(var(--accent))", fontWeight: "600" },
  {
    tag: tags.string,
    color: "rgb(var(--positive))",
  },
  // Names in double quotes are not text
  { tag: tags.special(tags.string), color: "rgb(var(--ink))" },
  { tag: [tags.number, tags.bool, tags.null], color: "rgb(var(--negative))" },
  { tag: tags.comment, color: "rgb(var(--muted))", fontStyle: "italic" },
]);

const theme = EditorView.theme({
  "&": { fontSize: "0.875rem", maxHeight: "40dvh" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "inherit", lineHeight: "1.6" },
  ".cm-content": { minHeight: "7.5rem", padding: "0.75rem 0" },
  ".cm-line": { padding: "0 0.875rem" },
  ".cm-placeholder": { color: "rgb(var(--muted))" },
});

const readSql = ({ doc, selection }: EditorState) => {
  const { from, to } = selection.main;
  const selected = doc.sliceString(from, to);
  return selected.trim()
    ? { text: selected, from }
    : { text: doc.toString(), from: 0 };
};

export const SqlEditor = ({
  ref,
  initialSql,
  tables,
  onChange,
  onRun,
}: SqlEditorProps) => {
  const parent = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>(null);
  const latest = useRef({ initialSql, onChange, onRun });
  useEffect(() => {
    latest.current = { initialSql, onChange, onRun };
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
      doc: latest.current.initialSql,
      extensions: [
        Prec.highest(keymap.of([runKey])),
        minimalSetup,
        closeBrackets(),
        keymap.of(closeBracketsKeymap),
        sql({ dialect: PostgreSQL, schema: tables, upperCaseKeywords: true }),
        syntaxHighlighting(highlight),
        theme,
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ "aria-label": "SQL" }),
        placeholder('SELECT * FROM "LedgerEntry"'),
        EditorView.updateListener.of(({ docChanged, state }) => {
          if (docChanged) latest.current.onChange(state.doc.toString());
        }),
      ],
    });
    view.current = editor;
    return () => editor.destroy();
  }, [tables]);

  useImperativeHandle(ref, () => ({
    getSql: () =>
      view.current ? readSql(view.current.state) : { text: "", from: 0 },
    setSql: (text) => {
      const editor = view.current;
      editor?.dispatch({
        changes: { from: 0, to: editor.state.doc.length, insert: text },
        selection: { anchor: text.length },
      });
      editor?.focus();
      parent.current?.scrollIntoView({ block: "nearest" });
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
