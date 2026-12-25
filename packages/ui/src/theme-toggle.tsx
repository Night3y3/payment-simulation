"use client";

import { Moon, Sun } from "lucide-react";
import { Button } from "./components/button";
import { useTheme } from "./use-theme";

export const ThemeToggle = () => {
  const { theme, setTheme } = useTheme();
  const isDark = theme === "dark";
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Dark mode"
      aria-pressed={theme && isDark}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      disabled={!theme}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="last:-mr-3 disabled:opacity-100"
    >
      <Moon className="dark:hidden" />
      <Sun className="hidden dark:block" />
    </Button>
  );
};
