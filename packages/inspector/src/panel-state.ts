import { useSyncExternalStore } from "react";
import { PANEL_COOKIE } from "./panel-script";

export type Tab = "guide" | "sql" | "flow" | "practice";

const TABS: readonly Tab[] = ["guide", "sql", "flow", "practice"];

export const tabId = (tab: Tab) => `inspector-tab-${tab}`;

const listeners = new Set<() => void>();

const readTab = (): Tab | undefined => {
  const value = document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(`${PANEL_COOKIE}=`))
    ?.slice(PANEL_COOKIE.length + 1);
  return TABS.find((tab) => tab === value);
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** The page makes room for the panel while it is marked */
export const markPanel = (isOpen: boolean) => {
  const { dataset } = document.documentElement;
  if (isOpen) dataset.inspector = "open";
  else delete dataset.inspector;
};

// Cookies ignore the port, so the panel stays open from the wallet to the bank and back
export const setOpenTab = (tab: Tab | undefined) => {
  document.cookie = tab
    ? `${PANEL_COOKIE}=${tab}; path=/; samesite=lax`
    : `${PANEL_COOKIE}=; path=/; samesite=lax; max-age=0`;
  markPanel(Boolean(tab));
  for (const listener of listeners) listener();
};

export const useOpenTab = () =>
  useSyncExternalStore(subscribe, readTab, () => undefined);
