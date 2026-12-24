import type { Trace } from "@repo/db/schema";
import { useCallback, useEffect, useState } from "react";

export type Recording = Omit<Trace, "startedAt" | "session"> & {
  startedAt: string;
};

export interface Recordings {
  status: "loading" | "on" | "off" | "unreachable";
  items: Recording[];
}

const ENDPOINT = "/api/inspector";
const POLL_MS = 1_000;

const start = () => fetch(ENDPOINT, { method: "POST" });

const load = async (version: string) => {
  const url = `${ENDPOINT}?version=${encodeURIComponent(version)}`;
  const response = await fetch(url);
  // The session is gone, for example because the browser cleared its cookies
  if (response.status !== 404) return response;
  const started = await start();
  return started.ok ? fetch(url) : started;
};

export const useRecordings = (isOpen: boolean, isShown: boolean) => {
  const [recordings, setRecordings] = useState<Recordings>({
    status: "loading",
    items: [],
  });

  useEffect(() => {
    if (isOpen) start().catch(() => undefined);
  }, [isOpen]);

  useEffect(() => {
    if (!isShown) return;
    let stopped = false;
    let timer: number;
    let version = "none";
    const poll = async () => {
      if (!document.hidden) {
        try {
          const response = await load(version);
          if (response.status === 404) {
            setRecordings({ status: "off", items: [] });
            return;
          }
          if (response.status === 200) {
            const list = await response.json();
            if (stopped) return;
            version = list.version;
            setRecordings({ status: "on", items: list.traces });
          } else if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }
        } catch {
          version = "none";
          if (!stopped) {
            setRecordings(({ items }) => ({ status: "unreachable", items }));
          }
        }
      }
      if (!stopped) timer = window.setTimeout(poll, POLL_MS);
    };
    void poll();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [isShown]);

  const clear = useCallback(async () => {
    const response = await fetch(ENDPOINT, { method: "DELETE" });
    if (response.ok) setRecordings({ status: "on", items: [] });
  }, []);

  return { ...recordings, clear };
};
