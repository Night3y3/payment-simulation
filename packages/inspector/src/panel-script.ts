export const PANEL_COOKIE = "paysim-inspector";

/** Runs before the first paint, so an open panel never pushes the page aside later */
export const PANEL_SCRIPT = `if (/(?:^|; )${PANEL_COOKIE}=\\w/.test(document.cookie))
  document.documentElement.dataset.inspector = "waiting";`;
