export const THEME_COOKIE = /(?:^|; )theme=(light|dark)/;

/** Runs before the first paint, so a page never shows in the wrong theme */
export const THEME_SCRIPT = `{
  const choice = document.cookie.match(${THEME_COOKIE})?.[1];
  const isDark = matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = choice ?? (isDark ? "dark" : "light");
}`;
