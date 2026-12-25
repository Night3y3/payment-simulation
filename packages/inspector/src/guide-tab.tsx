import { useState } from "react";
import type { PageGuide } from "./guide";
import { Pins } from "./pins";
import { findTarget, useTargets } from "./use-targets";

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const PageKeys = ({ guide }: { guide: PageGuide }) => {
  const [active, setActive] = useState<number>();
  const boxes = useTargets(guide.keys);

  const show = (index: number, target: string) => {
    setActive(index);
    findTarget(target)?.scrollIntoView({
      block: "center",
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  };

  return (
    <div className="px-5 py-5">
      <h3 className="text-xl font-semibold">{guide.title}</h3>
      <p className="mt-1 text-muted-foreground">{guide.purpose}</p>
      <ol className="-mx-2 mt-5 space-y-1">
        {guide.keys.map(({ target, label, does, appears }, index) => {
          const onPage = Boolean(boxes[index]);
          return (
            <li key={target}>
              <button
                type="button"
                aria-disabled={!onPage}
                onClick={() => show(index, target)}
                onMouseEnter={() => setActive(index)}
                onMouseLeave={() => setActive(undefined)}
                onFocus={() => setActive(index)}
                onBlur={() => setActive(undefined)}
                className="flex w-full gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-accent/60 aria-disabled:cursor-default aria-disabled:hover:bg-transparent"
              >
                <span
                  className={`mt-px grid h-6 w-6 shrink-0 place-items-center rounded-full text-sm font-semibold tabular-nums ${
                    onPage
                      ? "bg-primary text-primary-foreground"
                      : "border border-border text-muted-foreground"
                  }`}
                >
                  {index + 1}
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold">{label}</span>
                  <span className="block text-muted-foreground">{does}</span>
                  {!onPage && appears && (
                    <span className="mt-1 block text-sm text-muted-foreground">
                      Not on the page now. {appears}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <Pins boxes={boxes} active={active} />
    </div>
  );
};

export const GuideTab = ({ guide }: { guide: PageGuide | undefined }) =>
  guide ? (
    <PageKeys key={guide.path} guide={guide} />
  ) : (
    <p className="px-5 py-5 text-muted-foreground">
      There is no guide for this page. Open another one to see what it does.
    </p>
  );
