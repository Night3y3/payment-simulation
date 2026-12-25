import type { ReactNode } from "react";
import { ThemeToggle } from "./theme-toggle";

interface ShellProps {
  brand: string;
  nav?: ReactNode;
  account?: ReactNode;
  children: ReactNode;
}

export const Shell = ({ brand, nav, account, children }: ShellProps) => (
  <div className="flex min-h-screen flex-col">
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-1 px-4 sm:gap-x-8 sm:px-6">
        <p className="py-4 text-lg font-bold text-accent">{brand}</p>
        {nav && (
          <nav
            aria-label="Main"
            className="order-last -mx-4 flex w-[calc(100%+2rem)] gap-6 overflow-x-auto px-4 sm:order-none sm:mx-0 sm:w-auto sm:px-0"
          >
            {nav}
          </nav>
        )}
        <div className="ml-auto flex items-center py-3 sm:gap-2">
          <ThemeToggle />
          {account}
        </div>
      </div>
    </header>
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
      {children}
    </main>
    <footer className="mx-auto w-full max-w-5xl px-4 pb-6 text-sm text-muted sm:px-6">
      This is a simulation. No real money moves.
    </footer>
  </div>
);

export const navLinkClass = (active: boolean) =>
  `whitespace-nowrap border-b-2 py-3 font-medium sm:py-4 ${
    active
      ? "border-accent text-accent"
      : "border-transparent text-muted hover:text-ink"
  }`;

export const FormPage = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <div className="mx-auto max-w-sm">
    <h1 className="mb-6">{title}</h1>
    {children}
  </div>
);
