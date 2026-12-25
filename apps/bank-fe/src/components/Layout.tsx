import { Inspector } from "@repo/inspector/inspector";
import { navLinkClass, NavPill } from "@repo/ui/nav-pill";
import { PageTransition } from "@repo/ui/page-transition";
import { Shell } from "@repo/ui/shell";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { guides } from "../guides";

const LINKS = [
  { to: "/", label: "Account" },
  { to: "/inbox", label: "Simulated inbox" },
];

export const Layout = () => {
  const { pathname } = useLocation();
  return (
    <>
      <Shell
        brand="Passbook Bank"
        nav={LINKS.map(({ to, label }) => (
          <NavLink
            key={to}
            to={to}
            end
            className={({ isActive }) => navLinkClass(isActive)}
          >
            {({ isActive }) => (
              <NavPill active={isActive} name={to}>
                {label}
              </NavPill>
            )}
          </NavLink>
        ))}
      >
        <PageTransition page={pathname}>
          <Outlet />
        </PageTransition>
      </Shell>
      <Inspector guides={guides} pathname={pathname} />
    </>
  );
};
