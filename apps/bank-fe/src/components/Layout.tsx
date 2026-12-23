import { navLinkClass, Shell } from "@repo/ui/shell";
import { NavLink, Outlet } from "react-router-dom";

const LINKS = [
  { to: "/", label: "Account" },
  { to: "/inbox", label: "Simulated inbox" },
];

export const Layout = () => (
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
);
