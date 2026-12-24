import { Inspector } from "@repo/inspector/inspector";
import { navLinkClass, Shell } from "@repo/ui/shell";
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
            {label}
          </NavLink>
        ))}
      >
        <Outlet />
      </Shell>
      <Inspector guides={guides} pathname={pathname} />
    </>
  );
};
