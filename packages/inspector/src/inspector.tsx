"use client";

import { useIsPractising } from "@repo/practice/practice";
import { useIsHydrated } from "@repo/ui/use-is-hydrated";
import { type KeyboardEvent, lazy, Suspense, useEffect, useRef } from "react";
import { FlowTab } from "./flow-tab";
import { findGuide, type PageGuide } from "./guide";
import { GuideTab } from "./guide-tab";
import {
  markPanel,
  setOpenTab,
  type Tab,
  tabId,
  useOpenTab,
} from "./panel-state";
import { SqlTab } from "./sql-tab";
import { useRecordings } from "./use-recordings";

const importPracticeTab = () => import("./practice-tab");
const PracticeTab = lazy(async () => ({
  default: (await importPracticeTab()).PracticeTab,
}));

interface InspectorProps {
  guides: PageGuide[];
  pathname: string;
}

const TABS: { id: Tab; label: string }[] = [
  { id: "guide", label: "Guide" },
  { id: "sql", label: "SQL" },
  { id: "flow", label: "Flow" },
  { id: "practice", label: "Practice" },
];

const ARROW_STEP: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };

export const Inspector = ({ guides, pathname }: InspectorProps) => {
  const isHydrated = useIsHydrated();
  const openTab = useOpenTab();
  const launcher = useRef<HTMLButtonElement>(null);
  const selectedTab = useRef<HTMLButtonElement>(null);
  const isPractising = useIsPractising();
  const isOpen = openTab !== undefined;
  const { clear, ...recordings } = useRecordings(
    isOpen,
    openTab === "sql" || openTab === "flow",
  );

  useEffect(() => {
    if (isOpen) void importPracticeTab();
  }, [isOpen]);

  // Another tab may have opened or closed the panel
  useEffect(() => {
    if (isHydrated) markPanel(isOpen);
  }, [isHydrated, isOpen]);

  const open = () => {
    setOpenTab(isPractising ? "practice" : "guide");
    requestAnimationFrame(() => selectedTab.current?.focus());
  };
  const close = () => {
    setOpenTab(undefined);
    requestAnimationFrame(() => launcher.current?.focus());
  };
  const closeOnEscape = ({ key, target }: KeyboardEvent) => {
    const isInEditor = (target as Element).closest(".cm-editor");
    if (key === "Escape" && !isInEditor) close();
  };
  const onTabKey = (event: KeyboardEvent) => {
    const step = ARROW_STEP[event.key];
    if (!step) return;
    const index = TABS.findIndex(({ id }) => id === openTab);
    const next = TABS[(index + step + TABS.length) % TABS.length];
    setOpenTab(next?.id);
    requestAnimationFrame(() => selectedTab.current?.focus());
  };

  if (!isOpen) {
    return (
      <button
        ref={launcher}
        type="button"
        disabled={!isHydrated}
        onClick={open}
        className="inspector-launcher"
        data-practising={isPractising}
      >
        {isPractising ? "Practising SQL" : "Inspect"}
      </button>
    );
  }
  return (
    <aside
      aria-label="Inspector"
      className="inspector-panel"
      onKeyDown={closeOnEscape}
    >
      <div className="flex items-stretch border-b border-line pl-5 pr-2">
        <div
          role="tablist"
          aria-label="Inspector"
          className="flex flex-1 gap-5"
          onKeyDown={onTabKey}
        >
          {TABS.map(({ id, label }) => {
            const selected = id === openTab;
            return (
              <button
                key={id}
                ref={selected ? selectedTab : undefined}
                type="button"
                role="tab"
                id={tabId(id)}
                aria-selected={selected}
                aria-controls="inspector-content"
                tabIndex={selected ? 0 : -1}
                onClick={() => setOpenTab(id)}
                className={`border-b-2 py-3.5 font-semibold ${
                  selected
                    ? "border-accent text-accent"
                    : "border-transparent text-muted hover:text-ink"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={close}
          className="my-1.5 rounded px-3 font-medium text-muted hover:text-ink"
        >
          Close
        </button>
      </div>
      <div
        key={openTab}
        role="tabpanel"
        id="inspector-content"
        aria-labelledby={tabId(openTab)}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        {openTab === "guide" && (
          <GuideTab guide={findGuide(guides, pathname)} />
        )}
        {openTab === "sql" && <SqlTab {...recordings} onClear={clear} />}
        {openTab === "flow" && <FlowTab {...recordings} onClear={clear} />}
        {openTab === "practice" && (
          <Suspense>
            <PracticeTab />
          </Suspense>
        )}
      </div>
    </aside>
  );
};
