import { Button } from "@repo/ui/components/button";
import type { ReactNode } from "react";

interface ToolbarProps {
  children: ReactNode;
  canClear: boolean;
  onClear: () => void;
}

export const Toolbar = ({ children, canClear, onClear }: ToolbarProps) => (
  <div className="sticky top-0 z-10 flex min-h-[3.75rem] items-center justify-between gap-3 border-b border-border bg-card px-5 py-2.5">
    {children}
    <Button variant="ghost" size="sm" onClick={onClear} disabled={!canClear}>
      Clear
    </Button>
  </div>
);
