import { SignOutButton } from "@repo/auth/sign-out-button";
import { NavLink } from "@repo/ui/nav-link";
import { RouteTransition } from "@repo/ui/route-transition";
import { Shell } from "@repo/ui/shell";
import type { ReactNode } from "react";

const LINKS = [
  { href: "/", label: "Payments" },
  { href: "/withdraw", label: "Withdraw" },
];

export default function MerchantLayout({ children }: { children: ReactNode }) {
  return (
    <Shell
      brand="PaySim Merchant"
      nav={LINKS.map((link) => (
        <NavLink key={link.href} {...link} />
      ))}
      account={<SignOutButton />}
    >
      <RouteTransition>{children}</RouteTransition>
    </Shell>
  );
}
