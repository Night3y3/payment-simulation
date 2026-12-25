import { useSyncExternalStore } from "react";
import { THEME_COOKIE } from "./theme-script";

type Theme = "light" | "dark";

const THEME_CHANGE = "themechange";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

const darkQuery = () => window.matchMedia("(prefers-color-scheme: dark)");
const deviceTheme = (): Theme => (darkQuery().matches ? "dark" : "light");
const chosenTheme = () =>
  document.cookie.match(THEME_COOKIE)?.[1] as Theme | undefined;
const currentTheme = () => chosenTheme() ?? deviceTheme();

const applyTheme = (theme: Theme) => {
  const root = document.documentElement;
  if (root.dataset.theme === theme) return;
  // Controls with a transition would change later than the rest of the page
  root.toggleAttribute("data-switching-theme", true);
  root.dataset.theme = theme;
  root.getBoundingClientRect();
  root.removeAttribute("data-switching-theme");
};

const subscribe = (onChange: () => void) => {
  const update = () => {
    applyTheme(currentTheme());
    onChange();
  };
  const device = darkQuery();
  device.addEventListener("change", update);
  window.addEventListener(THEME_CHANGE, update);
  // Another tab may have changed the theme
  document.addEventListener("visibilitychange", update);
  // The device may have changed while the page was loading
  update();
  return () => {
    device.removeEventListener("change", update);
    window.removeEventListener(THEME_CHANGE, update);
    document.removeEventListener("visibilitychange", update);
  };
};

/** Cookies ignore the port, so the three apps share the choice. Picking the device's own theme follows the device again */
const toggleTheme = () => {
  // Not from the page, which changes a moment after the choice does
  const theme = currentTheme() === "dark" ? "light" : "dark";
  const maxAge = theme === deviceTheme() ? 0 : ONE_YEAR_SECONDS;
  document.cookie = `theme=${theme}; path=/; max-age=${maxAge}; samesite=lax`;
  const announce = () => window.dispatchEvent(new Event(THEME_CHANGE));
  if ("startViewTransition" in document) document.startViewTransition(announce);
  else announce();
};

export const useTheme = () => {
  const theme = useSyncExternalStore(subscribe, currentTheme, () => undefined);
  return { theme, toggleTheme };
};
