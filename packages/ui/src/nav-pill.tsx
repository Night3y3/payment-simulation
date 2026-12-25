import type { ReactNode } from "react";

export const navLinkClass = (active: boolean) =>
  `relative isolate whitespace-nowrap rounded-full px-2.5 py-1.5 font-medium transition-colors duration-200 lg:px-3.5 ${
    active
      ? "text-primary"
      : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
  }`;

/** The mark behind the open page. Its name lets the browser slide it from one link to the next */
export const NavPill = ({
  active,
  name,
  children,
}: {
  active: boolean;
  name: string;
  children: ReactNode;
}) => (
  <>
    {active && (
      <span
        aria-hidden="true"
        className="absolute inset-0 -z-10 rounded-full bg-accent"
        style={{ viewTransitionName: "nav-pill" }}
      />
    )}
    <span
      style={{
        viewTransitionName: `nav-label-${name.replace(/\W/g, "")}`,
        viewTransitionClass: "nav-label",
      }}
    >
      {children}
    </span>
  </>
);
