import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "../lib/utils";

const alertVariants = cva(
  "rounded-xl px-4 py-3 duration-300 animate-in fade-in-0 slide-in-from-top-1",
  {
    variants: {
      variant: {
        positive: "bg-positive/10 text-positive",
        destructive: "bg-destructive/10 text-destructive",
      },
    },
  },
);

export const Alert = ({
  className,
  variant,
  ...props
}: ComponentProps<"div"> & VariantProps<typeof alertVariants>) => (
  <div className={cn(alertVariants({ variant }), className)} {...props} />
);
