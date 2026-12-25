import type { ComponentProps } from "react";
import { cn } from "../lib/utils";

export const Card = ({ className, ...props }: ComponentProps<"div">) => (
  <div
    className={cn(
      "rounded-2xl border border-border/70 bg-card text-card-foreground shadow-sm",
      className,
    )}
    {...props}
  />
);

export const CardContent = ({ className, ...props }: ComponentProps<"div">) => (
  <div className={cn("p-5 sm:p-6", className)} {...props} />
);
