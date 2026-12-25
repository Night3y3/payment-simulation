import type { Owner } from "../types";
import { compareTables } from "./compare";
import { HAS_STARTED, LEAVE, resetTo } from "./copies";
import type {
  Attempt,
  Expectation,
  Mission,
  MissionResult,
  Run,
} from "./types";

const START_AGAIN =
  "The check could not run, because a table it needs is missing or different. Start the mission again, or fetch the real data.";
const EARLIER_RUNS =
  "Earlier runs count too. If you ran a change more than once, press Start over and run it once.";
const TRIED_ALONE =
  "This check tries only your last run, on fresh data. The data is back at the start, so you can try again.";
const CHANGES_DATA = /\b(insert|update|delete|merge)\b/i;

const idOf = (owner: Owner) => {
  if (owner.app === "wallet") return owner.userId;
  return owner.app === "merchant" ? owner.merchantId : owner.customerId;
};

/** Learners need their own id in a WHERE, and stories are the same for everyone */
export const describeOwner = (owner: Owner) => {
  if (owner.app === "wallet") return `Your "userId" is ${owner.userId}.`;
  if (owner.app === "merchant") {
    return `Your "merchantId" is ${owner.merchantId}.`;
  }
  return `Your "customerId" is ${owner.customerId}.`;
};

export const solutionFor = (mission: Mission, owner: Owner) =>
  mission.solution(idOf(owner));

/** Undoes every earlier change in the copy and adds the scenario. False if the copy is too damaged */
export const startMission = async (
  run: Run,
  mission: Mission,
  owner: Owner,
) => {
  const result = await run(resetTo(mission.setup?.(idOf(owner)) ?? ""));
  return result?.ok ?? false;
};

/** Puts the copy back to how it was before the first mission. Does nothing if none was started */
export const leaveMission = async (run: Run) => {
  const started = await run(HAS_STARTED);
  if (started?.ok && started.statements[0]?.rows[0]?.[0]) await run(LEAVE);
};

const lastTable = (attempt?: Attempt) =>
  attempt?.result.ok
    ? attempt.result.statements.findLast(({ columns }) => columns.length)
    : undefined;

const explainAttempt = ({ result }: Attempt) => {
  if (!result.ok) {
    return ["Your last run ended with an error. Fix that first."];
  }
  return result.wasUndone
    ? ["Your transaction was still open, so it was undone. End it with COMMIT."]
    : [];
};

const checkAnswer = async (
  run: Run,
  solution: string,
  orderBy?: string,
  attempt?: Attempt,
) => {
  const answer = lastTable(attempt);
  if (!answer) return ["Run a query that returns rows first, then check it."];
  const result = await run(solution);
  const expected = result && lastTable({ sql: solution, result });
  return expected ? compareTables(answer, expected, orderBy) : [START_AGAIN];
};

const findUnmet = async (run: Run, expectations: Expectation[]) => {
  const result = await run(
    `SELECT ${expectations.map(({ isMet }) => `(${isMet})`).join(", ")}`,
  );
  const row = result?.ok && result.statements[0]?.rows[0];
  if (!row) return [START_AGAIN];
  return expectations
    .filter((_, index) => row[index] !== true)
    .map(({ feedback }) => feedback);
};

const checkState = async (
  run: Run,
  expectations: Expectation[],
  attempt?: Attempt,
) => {
  const unmet = await findUnmet(run, expectations);
  if (!unmet.length || unmet.includes(START_AGAIN)) return unmet;
  const problem = attempt ? explainAttempt(attempt) : [];
  return problem.length ? problem : [...unmet, EARLIER_RUNS];
};

/** Tries the learner's last run twice from the start, so earlier runs cannot hide a mistake */
const checkRepeat = async (
  run: Run,
  mission: Mission,
  owner: Owner,
  expectations: Expectation[],
  attempt?: Attempt,
) => {
  const problem = attempt ? explainAttempt(attempt) : [];
  if (problem.length) return problem;
  if (!attempt || !CHANGES_DATA.test(attempt.sql)) {
    return [
      "Run the SQL that makes the whole change, then check it. The check tries your last run twice, on fresh data.",
    ];
  }

  const tryOnce = async () => {
    await run(attempt.sql);
    return findUnmet(run, expectations);
  };
  if (!(await startMission(run, mission, owner))) return [START_AGAIN];
  const first = await tryOnce();
  const second = first.length ? [] : await tryOnce();
  if (!first.length && !second.length) return [];

  await startMission(run, mission, owner);
  return first.length
    ? [...first, TRIED_ALONE]
    : [
        "It worked once, but we ran your SQL a second time and the data changed again. Make a repeat harmless.",
        ...second,
        TRIED_ALONE,
      ];
};

export const checkMission = async (
  run: Run,
  mission: Mission,
  owner: Owner,
  attempt?: Attempt,
): Promise<MissionResult> => {
  const { check, solution } = mission;
  const ownerId = idOf(owner);
  let feedback: string[];
  if (check.kind === "answer") {
    feedback = await checkAnswer(
      run,
      solution(ownerId),
      check.orderBy,
      attempt,
    );
    if (feedback.length && attempt) {
      feedback = [...explainAttempt(attempt), ...feedback];
    }
  } else if (check.isRepeated) {
    feedback = await checkRepeat(
      run,
      mission,
      owner,
      check.expect(ownerId),
      attempt,
    );
  } else {
    feedback = await checkState(run, check.expect(ownerId), attempt);
  }
  return { passed: !feedback.length, feedback };
};
