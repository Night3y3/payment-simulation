import { ChevronRight } from "lucide-react";

/** Turns with the collapsible trigger it sits in */
export const Chevron = () => (
  <ChevronRight
    aria-hidden="true"
    className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-90"
  />
);
