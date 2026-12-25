"use client";

import { useTheme } from "./use-theme";

const ICON = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

export const ThemeToggle = () => {
  const { theme, setTheme } = useTheme();
  const isDark = theme === "dark";
  return (
    <button
      type="button"
      aria-label="Dark mode"
      aria-pressed={theme && isDark}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      disabled={!theme}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="grid size-11 place-items-center last:-mr-3 rounded text-muted transition-colors hover:bg-accent-soft hover:text-ink"
    >
      <svg {...ICON} className="size-5 dark:hidden">
        <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
      </svg>
      <svg {...ICON} className="hidden size-5 dark:block">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
    </button>
  );
};
