import { SignOutButton } from "@repo/auth/sign-out-button";
import { NavLink } from "@repo/ui/nav-link";
import { RouteTransition } from "@repo/ui/route-transition";
import { Shell } from "@repo/ui/shell";
import type { ReactNode } from "react";

const LINKS = [
  { href: "/dashboard", label: "Overview" },
  { href: "/p2p", label: "Send" },
  { href: "/transfer", label: "Bank transfers" },
  { href: "/transactions", label: "History" },
];

export default function WalletLayout({ children }: { children: ReactNode }) {
  return (
    <Shell
      brand="PaySim Wallet"
      nav={LINKS.map((link) => (
        <NavLink key={link.href} {...link} />
      ))}
      account={<SignOutButton />}
    >
      <RouteTransition>{children}</RouteTransition>
    </Shell>
  );
}
