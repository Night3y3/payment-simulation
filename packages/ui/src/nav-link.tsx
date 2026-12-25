"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { navLinkClass, NavPill } from "./nav-pill";

export const NavLink = ({ href, label }: { href: string; label: string }) => {
  const active = usePathname() === href;
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={navLinkClass(active)}
    >
      <NavPill active={active} name={href}>
        {label}
      </NavPill>
    </Link>
  );
};
