import {
  checkMission,
  describeOwner,
  leaveMission,
  type Level,
  type Mission,
  missions,
  solutionFor,
  startMission,
} from "@repo/practice/missions";
import { run } from "@repo/practice/practice";
import type { Owner } from "@repo/practice/types";
import { Button } from "@repo/ui/button";
import { Notice } from "@repo/ui/notice";
import { useEffect, useState } from "react";
import { Chevron } from "./chevron";
import { readSolved, saveSolved } from "./solved-missions";
import type { MissionProgress, Workspace } from "./use-workspace";

const LEVELS: Level[] = ["Read", "Report", "Move money", "Fix an incident"];

const CANNOT_START =
  "Your copy has changed too much to start this. Fetch the real data first.";

const STORY_ID = "mission-story";
const VERDICT_ID = "mission-verdict";
const TOGGLE_ID = "missions-toggle";

const linkClass =
  "rounded px-2 py-1 font-medium text-accent hover:bg-accent-soft disabled:opacity-50 disabled:hover:bg-transparent";

interface MissionListProps {
  list: Mission[];
  solved: string[];
  isBusy: boolean;
  onStart: (mission: Mission) => void;
}

const MissionList = ({ list, solved, isBusy, onStart }: MissionListProps) => (
  <div className="space-y-4 border-t border-line px-3 pb-3 pt-3">
    <p className="text-sm text-muted">
      Real problems from payment companies. Starting one resets your copy and
      adds the rows it needs.
    </p>
    {LEVELS.map((level) => {
      const items = list.filter((mission) => mission.level === level);
      if (!items.length) return null;
      return (
        <section key={level}>
          <h4 className="text-sm font-semibold text-muted">{level}</h4>
          <ul className="mt-1">
            {items.map((mission) => (
              <li key={mission.id}>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onStart(mission)}
                  className="-mx-2 flex w-[calc(100%+1rem)] items-baseline justify-between gap-3 rounded px-2 py-1.5 text-left font-medium hover:bg-accent-soft"
                >
                  {mission.title}
                  {solved.includes(mission.id) && (
                    <span className="shrink-0 text-sm text-positive">
                      Solved
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      );
    })}
  </div>
);

interface MissionStoryProps {
  progress: MissionProgress;
  owner: Owner;
  onChange: (progress: MissionProgress) => void;
  onWrite: (sql: string) => void;
}

const MissionStory = ({
  progress,
  owner,
  onChange,
  onWrite,
}: MissionStoryProps) => {
  const { mission, hintsShown, isAnswerShown, isSolved } = progress;
  const { level, title, story, tables, hints } = mission;
  const answer = solutionFor(mission, owner);
  return (
    <article
      id={STORY_ID}
      tabIndex={-1}
      aria-label={title}
      className="scroll-mt-24 space-y-3 border-t border-line px-3 pb-3 pt-3"
    >
      <div>
        <p className="text-sm text-muted">{level}</p>
        <h3 className="text-lg font-semibold">{title}</h3>
      </div>
      <p>{story}</p>
      <p className="text-sm text-muted">
        {describeOwner(owner)} Look at {tables.join(", ")}.
      </p>
      {hintsShown > 0 && (
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          {hints.slice(0, hintsShown).map((hint) => (
            <li key={hint}>{hint}</li>
          ))}
        </ol>
      )}
      {isAnswerShown && (
        <pre className="max-h-[40dvh] overflow-auto rounded border border-line bg-paper px-3 py-2.5 font-mono text-[0.8125rem] leading-relaxed">
          <code>{answer}</code>
        </pre>
      )}
      <div className="-mx-2 flex flex-wrap items-center gap-1">
        {hintsShown < hints.length && !isSolved && (
          <button
            type="button"
            onClick={() =>
              onChange({ ...progress, hintsShown: hintsShown + 1 })
            }
            className={linkClass}
          >
            {hintsShown ? "Another hint" : "Hint"}
          </button>
        )}
        <button
          type="button"
          onClick={() =>
            onChange({ ...progress, isAnswerShown: !isAnswerShown })
          }
          className={linkClass}
        >
          {isAnswerShown ? "Hide the answer" : "Show the answer"}
        </button>
        {isAnswerShown && (
          <button
            type="button"
            onClick={() => onWrite(answer)}
            className={linkClass}
          >
            Put it in the editor
          </button>
        )}
      </div>
    </article>
  );
};

interface UseMissionsOptions {
  owner: Owner;
  workspace: Workspace;
  onChange: (change: Partial<Workspace>) => void;
  onWrite: (sql: string) => void;
}

/** The story goes above the editor and the verdict below its results, so they share this */
export const useMissions = ({
  owner,
  workspace: { outcome, progress },
  onChange,
  onWrite,
}: UseMissionsOptions) => {
  const list = missions[owner.app];
  const [solved, setSolved] = useState(readSolved);
  const [isListOpen, setIsListOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [target, setTarget] = useState<{ id: string }>();

  // The button that was pressed is gone, so the keyboard and the eye go to what replaced it
  useEffect(() => {
    const element = target && document.getElementById(target.id);
    element?.focus({ preventScroll: true });
    element?.scrollIntoView({ block: "start" });
  }, [target]);

  const start = async (mission: Mission) => {
    setIsBusy(true);
    const isStarted = await startMission(run, mission, owner);
    setIsBusy(false);
    setError(isStarted ? undefined : CANNOT_START);
    if (!isStarted) return;
    setIsListOpen(false);
    if (mission.id !== progress?.mission.id) onWrite("");
    onChange({
      outcome: undefined,
      progress: {
        mission,
        hintsShown: 0,
        isAnswerShown: false,
        isSolved: false,
        feedback: [],
      },
    });
    setTarget({ id: STORY_ID });
  };
  const leave = async () => {
    await leaveMission(run);
    onChange({ outcome: undefined, progress: undefined });
    setTarget({ id: TOGGLE_ID });
  };
  const check = async () => {
    if (!progress || isBusy) return;
    setIsBusy(true);
    const { mission } = progress;
    onChange({ progress: { ...progress, feedback: [] } });
    const { passed, feedback } = await checkMission(
      run,
      mission,
      owner,
      outcome,
    );
    setIsBusy(false);
    onChange({
      progress: {
        ...progress,
        isSolved: passed,
        feedback: passed ? [] : feedback,
      },
    });
    if (!passed) return;
    setSolved(saveSolved(mission.id));
    setTarget({ id: VERDICT_ID });
  };

  return {
    list,
    owner,
    solved,
    progress,
    error,
    isBusy,
    isListOpen,
    setIsListOpen,
    start,
    leave,
    check,
    onChange,
    onWrite,
  };
};

type MissionsProps = ReturnType<typeof useMissions>;

export const Missions = ({
  list,
  owner,
  solved,
  progress,
  error,
  isBusy,
  isListOpen,
  setIsListOpen,
  start,
  leave,
  onChange,
  onWrite,
}: MissionsProps) => (
  <section
    aria-label="Missions"
    className="mx-5 mt-4 rounded border border-line bg-surface"
  >
    <div className="flex items-center justify-between gap-3">
      <button
        type="button"
        id={TOGGLE_ID}
        aria-expanded={isListOpen}
        onClick={() => setIsListOpen(!isListOpen)}
        className="flex flex-1 items-start gap-3 px-3 py-2.5 text-left"
      >
        <Chevron isOpen={isListOpen} />
        <span className="font-semibold">Missions</span>
        <span className="text-sm text-muted">
          {list.filter(({ id }) => solved.includes(id)).length} of {list.length}{" "}
          solved
        </span>
      </button>
      {progress && !isListOpen && (
        <button
          type="button"
          onClick={leave}
          className={`mr-1 text-sm ${linkClass}`}
        >
          Leave mission
        </button>
      )}
    </div>
    {error && (
      <div className="px-3 pb-3">
        <Notice tone="negative">{error}</Notice>
      </div>
    )}
    {isListOpen && (
      <MissionList
        list={list}
        solved={solved}
        isBusy={isBusy}
        onStart={start}
      />
    )}
    {progress && !isListOpen && (
      <MissionStory
        progress={progress}
        owner={owner}
        onChange={(changed) => onChange({ progress: changed })}
        onWrite={onWrite}
      />
    )}
  </section>
);

export const MissionVerdict = ({
  list,
  progress,
  isBusy,
  start,
  check,
}: MissionsProps) => {
  if (!progress) return null;
  const { mission, isSolved, feedback } = progress;
  const next = list[list.indexOf(mission) + 1];
  return (
    <section
      id={VERDICT_ID}
      tabIndex={-1}
      aria-label="Your answer"
      className="scroll-mt-24 mx-5 mb-5 space-y-3 border-t border-line pt-4"
    >
      <div aria-live="polite" className="space-y-3">
        {feedback.map((line) => (
          <Notice key={line} tone="negative">
            {line}
          </Notice>
        ))}
        {isSolved && (
          <>
            <Notice tone="positive">Solved. That is the right result.</Notice>
            <div>
              <h4 className="font-semibold">How payment companies do it</h4>
              <p className="mt-1">{mission.concept}</p>
            </div>
          </>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {!isSolved && (
          <Button onClick={check} aria-disabled={isBusy}>
            Check my answer
          </Button>
        )}
        {isSolved && next && (
          <Button onClick={() => start(next)} disabled={isBusy}>
            Next mission
          </Button>
        )}
        <button
          type="button"
          onClick={() => start(mission)}
          disabled={isBusy}
          className={linkClass}
        >
          Start over
        </button>
      </div>
    </section>
  );
};
