"use client";

import { useIsPractising } from "@repo/practice/practice";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

const FIRST_DELAY_MS = 1_000;
const MAX_DELAY_MS = 30_000;

export const RefreshWhilePending = () => {
  const router = useRouter();
  const isPractising = useIsPractising();

  useEffect(() => {
    if (isPractising) return;
    let delay = FIRST_DELAY_MS;
    let timer: number;
    const schedule = () => {
      timer = window.setTimeout(() => {
        if (!document.hidden) router.refresh();
        delay = Math.min(delay * 1.5, MAX_DELAY_MS);
        schedule();
      }, delay);
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [router, isPractising]);

  return null;
};
