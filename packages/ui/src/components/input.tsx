import type { ComponentProps } from "react";
import { cn } from "../lib/utils";

export const Input = ({ className, ...props }: ComponentProps<"input">) => (
  <input
    className={cn(
      "h-11 w-full rounded-xl border border-input bg-card px-3.5 shadow-sm transition duration-200 placeholder:text-muted-foreground/70 hover:border-muted-foreground/60 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  />
);
