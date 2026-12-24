import type { ReactNode } from "react";

interface ToolbarProps {
  children: ReactNode;
  canClear: boolean;
  onClear: () => void;
}

export const Toolbar = ({ children, canClear, onClear }: ToolbarProps) => (
  <div className="sticky top-0 z-10 flex min-h-[3.75rem] items-center justify-between gap-3 border-b border-line bg-surface px-5 py-2.5">
    {children}
    <button
      type="button"
      onClick={onClear}
      disabled={!canClear}
      className="rounded px-2 py-1 font-medium text-muted hover:text-ink disabled:opacity-50"
    >
      Clear
    </button>
  </div>
);
