import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase, runSql } from "../src/database";
import {
  checkMission,
  describeOwner,
  leaveMission,
  type Mission,
  missions,
  solutionFor,
  startMission,
} from "../src/missions";
import { answers, depositSteps } from "./missions.answers";
import { accounts } from "./missions.snapshots";

const TIMEOUT = 60_000;

const EARLIER_RUNS = /^Earlier runs count too/;

/** Sending or holding money twice on purpose is two payments, not a mistake */
const MOVES_AGAIN = ["send-money", "hold-withdrawal"];

const EVERYTHING = `SELECT (SELECT json_agg(l ORDER BY l."id") FROM (SELECT "id", "userId", "amount", "balanceAfter" FROM "LedgerEntry") l), (SELECT json_agg(b ORDER BY b."id") FROM "Balance" b), (SELECT json_agg(m ORDER BY m."id") FROM "Merchant" m), (SELECT json_agg(a ORDER BY a."id") FROM bank."BankAccount" a), (SELECT count(*) FROM "p2pTransfer"), (SELECT json_agg(o ORDER BY o."id") FROM (SELECT "id", "status" FROM "OffRampTransaction") o), (SELECT json_agg(d ORDER BY d."id") FROM (SELECT "id", "status" FROM "OnRampTransaction") d)`;

const consistencyOf = {
  wallet: (id: number) =>
    `SELECT (SELECT "amount" + "locked" FROM "Balance" WHERE "userId" = ${id}) = (SELECT "balanceAfter" FROM "LedgerEntry" WHERE "userId" = ${id} ORDER BY "id" DESC LIMIT 1)`,
  merchant: () => "SELECT true",
  bank: (id: number) =>
    `SELECT "balance" = (SELECT "balanceAfter" FROM bank."BankEntry" e WHERE e."accountId" = a."id" ORDER BY e."id" DESC LIMIT 1) FROM bank."BankAccount" a WHERE "customerId" = ${id}`,
};

describe.each(accounts)("$name", ({ snapshot }) => {
  const { owner } = snapshot;
  const ownerId = Object.values(owner).find(
    (value) => typeof value === "number",
  );
  let database: PGlite;
  beforeAll(async () => {
    database = await createDatabase(snapshot);
  }, TIMEOUT);

  const run = (sql: string) => runSql(database, sql);
  const start = async (mission: Mission) =>
    expect(await startMission(run, mission, owner)).toBe(true);
  const attempt = async (mission: Mission, sql: string) =>
    checkMission(run, mission, owner, { sql, result: await run(sql) });
  const rowsOf = async (sql: string) => {
    const result = await run(sql);
    return result.ok ? result.statements[0]?.rows : result.error;
  };

  describe.each(missions[owner.app])("$id", (mission) => {
    const { right = [], wrong } = answers[mission.id]?.(ownerId ?? 0) ?? {
      wrong: [],
    };

    it(
      "is not done before the learner does anything",
      { timeout: TIMEOUT },
      async () => {
        await start(mission);
        const untouched = await checkMission(run, mission, owner);
        expect(untouched.passed).toBe(false);
        expect(untouched.feedback).not.toHaveLength(0);
        expect(untouched.feedback.join()).not.toContain("could not run");
        expect((await attempt(mission, "SELECT 1")).passed).toBe(false);
      },
    );

    it(
      "accepts the solution, also after a restart",
      { timeout: TIMEOUT },
      async () => {
        await start(mission);
        await start(mission);
        const solution = solutionFor(mission, owner);
        expect(await attempt(mission, solution)).toEqual({
          passed: true,
          feedback: [],
        });
        expect(await rowsOf(consistencyOf[owner.app](ownerId ?? 0))).toEqual([
          [true],
        ]);
      },
    );

    it.runIf(
      mission.check.kind === "change" && !MOVES_AGAIN.includes(mission.id),
    )(
      "has a solution that changes nothing when repeated",
      { timeout: TIMEOUT },
      async () => {
        await start(mission);
        const solution = solutionFor(mission, owner);
        await run(solution);
        const money = await rowsOf(EVERYTHING);
        expect((await attempt(mission, solution)).passed).toBe(true);
        expect(await rowsOf(EVERYTHING)).toEqual(money);
      },
    );

    it("accepts other right answers", { timeout: TIMEOUT }, async () => {
      for (const sql of right) {
        await start(mission);
        expect(await attempt(mission, sql), sql).toEqual({
          passed: true,
          feedback: [],
        });
      }
    });

    it("explains wrong answers", { timeout: TIMEOUT }, async () => {
      expect(wrong).not.toHaveLength(0);
      for (const { sql, feedback } of wrong) {
        await start(mission);
        const result = await attempt(mission, sql);
        expect(result.passed, sql).toBe(false);
        expect(result.feedback.join("\n"), sql).toMatch(feedback);
        const { check } = mission;
        const countsEarlierRuns = check.kind === "change" && !check.isRepeated;
        expect(EARLIER_RUNS.test(result.feedback.at(-1) ?? ""), sql).toBe(
          countsEarlierRuns,
        );
      }
    });
  });

  it(
    "lets every mission follow the one before",
    { timeout: TIMEOUT },
    async () => {
      for (const mission of missions[owner.app]) {
        await start(mission);
        const result = await attempt(mission, solutionFor(mission, owner));
        expect(result, mission.id).toEqual({ passed: true, feedback: [] });
      }
    },
  );

  it(
    "undoes earlier changes when a mission starts",
    { timeout: TIMEOUT },
    async () => {
      const [mission] = missions[owner.app];
      if (!mission) throw new Error("There is no mission");
      await start(mission);
      const fresh = await rowsOf(EVERYTHING);
      await run(
        `DELETE FROM "LedgerEntry"; UPDATE "Balance" SET "amount" = 0; UPDATE "Merchant" SET "balance" = 1; UPDATE bank."BankAccount" SET "balance" = 2;`,
      );
      expect(await rowsOf(EVERYTHING)).not.toEqual(fresh);
      await start(mission);
      expect(await rowsOf(EVERYTHING)).toEqual(fresh);
    },
  );

  it("puts the copy back after a mission", { timeout: TIMEOUT }, async () => {
    const [mission] = missions[owner.app];
    if (!mission) throw new Error("There is no mission");
    const helpers = `SELECT count(*)::int FROM pg_namespace WHERE nspname LIKE 'mission%'`;
    const changeName = `UPDATE "User" SET "name" = 'Changed'; UPDATE "Merchant" SET "locked" = "locked" + 1; UPDATE bank."BankAccount" SET "balance" = "balance" + 1; UPDATE "Balance" SET "locked" = "locked" + 1`;

    await leaveMission(run);
    const real = await rowsOf(EVERYTHING);
    await leaveMission(run);
    expect(await rowsOf(EVERYTHING)).toEqual(real);

    await run(changeName);
    const changed = await rowsOf(EVERYTHING);
    expect(changed).not.toEqual(real);
    await start(mission);
    await run(changeName);
    await leaveMission(run);
    expect(await rowsOf(EVERYTHING)).toEqual(changed);
    expect(await rowsOf(helpers)).toEqual([[0]]);
  });

  it.runIf(owner.app === "wallet")(
    "moves nothing when there is too little money",
    { timeout: TIMEOUT },
    async () => {
      for (const mission of missions.wallet.filter(({ id }) =>
        MOVES_AGAIN.includes(id),
      )) {
        await start(mission);
        await run(
          `UPDATE "Balance" SET "amount" = 100 WHERE "userId" = ${ownerId}`,
        );
        const poor = await rowsOf(EVERYTHING);
        expect((await run(solutionFor(mission, owner))).ok).toBe(false);
        expect(await rowsOf(EVERYTHING)).toEqual(poor);
      }
    },
  );

  it.runIf(owner.app === "bank")(
    "does not blame the customer's own account when older entries are missing",
    { timeout: TIMEOUT },
    async () => {
      const mission = missions.bank.find(({ id }) => id === "balance-check");
      if (!mission) throw new Error("There is no such mission");
      await start(mission);
      const wrong = await rowsOf(solutionFor(mission, owner));
      expect(wrong).toHaveLength(2);
      expect(JSON.stringify(wrong)).not.toContain("500000000001");
    },
  );

  it.runIf(owner.app === "wallet")(
    "judges the deposit by the last run alone",
    { timeout: TIMEOUT },
    async () => {
      const mission = missions.wallet.find(({ id }) => id === "deposit-once");
      if (!mission) throw new Error("There is no such mission");
      const { credit, status } = depositSteps(ownerId ?? 0);

      await start(mission);
      const fresh = await rowsOf(EVERYTHING);
      await run(status + credit);
      expect(
        (await attempt(mission, `UPDATE "Nothing" SET "status" = 1`)).feedback,
      ).toEqual(["Your last run ended with an error. Fix that first."]);

      await start(mission);
      await run(credit);
      const inSteps = await attempt(mission, status);
      expect(inSteps.passed).toBe(false);
      expect(inSteps.feedback.at(-1)).toMatch(/only your last run/);
      expect(await rowsOf(EVERYTHING)).toEqual(fresh);

      const solution = solutionFor(mission, owner);
      await run(solution);
      const done = await rowsOf(EVERYTHING);
      expect((await attempt(mission, "SELECT 1")).passed).toBe(false);
      expect(await rowsOf(EVERYTHING)).toEqual(done);
      expect((await attempt(mission, solution)).passed).toBe(true);
      expect(await rowsOf(EVERYTHING)).toEqual(done);
    },
  );

  it(
    "tells learners about open transactions, errors and missing tables",
    { timeout: TIMEOUT },
    async () => {
      const mission = missions[owner.app].find(
        ({ check }) => check.kind === "change",
      );
      if (!mission) throw new Error("There is no mission");
      await start(mission);
      const solution = `BEGIN;\n${solutionFor(mission, owner).replaceAll(/^(BEGIN|COMMIT);$/gm, "")}`;
      expect((await attempt(mission, solution)).feedback).toEqual([
        expect.stringMatching(/COMMIT/),
      ]);
      expect((await attempt(mission, "SELEC")).feedback).toEqual([
        "Your last run ended with an error. Fix that first.",
      ]);
      await run(
        `ALTER TABLE "Balance" DROP COLUMN "amount"; ALTER TABLE bank."WebhookDelivery" DROP COLUMN "attempts"; ALTER TABLE "Merchant" DROP COLUMN "balance" CASCADE`,
      );
      expect((await checkMission(run, mission, owner)).feedback[0]).toMatch(
        /could not run/,
      );
      expect(await startMission(run, mission, owner)).toBe(false);
    },
  );
});

it("gives every mission its own id and enough to read", () => {
  const all = Object.values(missions).flat();
  expect(new Set(all.map(({ id }) => id)).size).toBe(all.length);
  for (const { hints, tables, story, concept, title } of all) {
    expect(hints.length).toBeGreaterThanOrEqual(2);
    expect(tables).not.toHaveLength(0);
    expect([title, story, concept, ...hints].join()).not.toContain("\u2014");
  }
});

it("tells learners their own id", () => {
  expect(describeOwner({ app: "wallet", userId: 7 })).toBe(
    'Your "userId" is 7.',
  );
});
