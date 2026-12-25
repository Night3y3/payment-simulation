import { RouteTransition } from "@repo/ui/route-transition";
import { Shell } from "@repo/ui/shell";
import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <Shell brand="PaySim Wallet">
      <RouteTransition>{children}</RouteTransition>
    </Shell>
  );
}
