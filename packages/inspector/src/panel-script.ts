export const PANEL_COOKIE = "paysim-inspector";

/** Runs before the first paint, so an open panel never pushes the page aside later */
export const PANEL_SCRIPT = `document.documentElement.toggleAttribute(
  "data-inspector",
  /(?:^|; )${PANEL_COOKIE}=\\w/.test(document.cookie),
);`;
