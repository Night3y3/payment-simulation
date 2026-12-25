import { useEffect, useState } from "react";
import type { GuideKey } from "./guide";

export interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const findTarget = (selector: string) =>
  [...document.querySelectorAll<HTMLElement>(selector)].find(
    (element) => element.getClientRects().length > 0,
  );

const measure = ({ target }: GuideKey): Box | null => {
  const element = findTarget(target);
  if (!element) return null;
  const { top, left, width, height } = element.getBoundingClientRect();
  return {
    top: Math.round(top + window.scrollY),
    left: Math.round(left + window.scrollX),
    width: Math.round(width),
    height: Math.round(height),
  };
};

export const useTargets = (keys: GuideKey[]) => {
  const [boxes, setBoxes] = useState<(Box | null)[]>([]);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const next = keys.map(measure);
      setBoxes((current) =>
        JSON.stringify(current) === JSON.stringify(next) ? current : next,
      );
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };
    const mutations = new MutationObserver(schedule);
    mutations.observe(document.body, { childList: true, subtree: true });
    const resizes = new ResizeObserver(schedule);
    resizes.observe(document.body);
    // Catches controls inside a container that scrolls by itself, like the phone navigation
    document.addEventListener("scroll", schedule, true);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      mutations.disconnect();
      resizes.disconnect();
      document.removeEventListener("scroll", schedule, true);
    };
  }, [keys]);

  return boxes;
};
