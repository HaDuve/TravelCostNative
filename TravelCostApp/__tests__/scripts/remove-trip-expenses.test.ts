/**
 * Removing the Expenses from the trips (#406) once their own node has them all.
 */
import { createFakeRtdb, makeTrip } from "../fixtures/fake-rtdb";

const { runBackfill } = require("../../scripts/backfill-expenses");
const { removeTripExpenses } = require("../../scripts/remove-trip-expenses");

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value));
const closedRules = {
  rules: { trips: { $tripId: { $userId: { expenses: { ".validate": false } } } } },
};

async function setup({ isCopied = true, rules = closedRules as object } = {}) {
  const { root, axiosImpl, rules: fakeRules } = createFakeRtdb({
    trips: {
      lisbon: makeTrip({ uids: ["alice", "bob"], expensesPerUid: 3 }),
      porto: makeTrip({ uids: ["alice"], expensesPerUid: 2 }),
      empty: { tripName: "No Expenses yet" },
    },
    users: { alice: { userName: "Alice" } },
  });
  fakeRules.areChecked = false;
  root.trips.lisbon.alice.expenses["-ealice0"].isDeleted = true;
  const updates: Record<string, unknown>[] = [];
  const lines: string[] = [];
  const events: string[] = [];
  const db = {
    get: async (path: string) =>
      path === ".settings/rules"
        ? rules
        : clone((await axiosImpl.get(`https://db/${path}.json`)).data),
    update: async (update: Record<string, unknown>) => {
      events.push("update");
      updates.push(update);
      await axiosImpl.patch("https://db/.json", update);
    },
  };
  const quiet = { delayMs: 0, log: () => undefined };
  if (isCopied) await runBackfill(db, quiet);
  updates.length = events.length = 0;
  const saved: { database?: any; restore?: any } = {};
  const run = (options = {}) =>
    removeTripExpenses(db, {
      delayMs: 0,
      log: (line: string) => lines.push(line),
      saveBackup: (database: object, restore: object) => {
        events.push("backup");
        Object.assign(saved, { database: clone(database), restore });
      },
      ...options,
    });
  return { root, db, updates, lines, events, saved, run };
}

describe("removing the Expenses from the trips", () => {
  test("leaves the trips with their metadata, and every Expense in its own node", async () => {
    const { root, run } = await setup();
    const before = clone(root);
    expect(await run()).toEqual({ removed: 8, left: 0 });
    const { alice, bob, ...lisbon } = before.trips.lisbon;
    expect(root.trips.lisbon).toEqual({
      ...lisbon,
      alice: { expenses: {} },
      bob: { expenses: {} },
    });
    expect(root.expenses).toEqual(before.expenses);
    expect(root.users).toEqual(before.users);
    expect(await run()).toEqual({ removed: 0, left: 0 });
  });

  test("a dry run changes nothing and needs no closed rules", async () => {
    const { root, events, lines, run } = await setup({ rules: { rules: {} } });
    const before = clone(root);
    expect(await run({ dryRun: true })).toEqual({ removed: 0, left: 8 });
    expect(root).toEqual(before);
    expect(events).toEqual([]);
    expect(lines).toContainEqual(expect.stringMatching(/^lisbon: 6 Expenses/));
    expect(lines).toContainEqual(expect.stringMatching(/live rules still take/));
  });

  test("refuses while the live rules still take Expenses in a trip", async () => {
    const { events, run } = await setup({ rules: { rules: {} } });
    await expect(run()).rejects.toThrow(/live rules still take/);
    expect(events).toEqual([]);
  });

  test.each([
    ["is missing in its own node", (own: any) => delete own.lisbon.bob["-ebob1"]],
    ["is older in its own node", (own: any) => {
      own.lisbon.bob["-ebob1"] = { ...own.lisbon.bob["-ebob1"], amount: 1, serverTimestamp: 1 };
    }],
  ])("removes nothing at all if one Expense %s", async (_what, change) => {
    const { root, events, lines, run } = await setup();
    change(root.expenses);
    await expect(run()).rejects.toThrow(/backfill-expenses/);
    expect(events).toEqual([]);
    expect(lines).toContainEqual(expect.stringMatching(/^lisbon: .*1 to copy/));
  });

  test("an Expense changed or added since the switch does not stop it", async () => {
    const { root, run } = await setup();
    const own = root.expenses.lisbon.bob;
    own["-ebob1"] = { ...own["-ebob1"], amount: 1, serverTimestamp: Date.now() };
    own["-new"] = { ...own["-ebob1"] };
    expect(await run()).toEqual({ removed: 8, left: 0 });
    expect(own["-ebob1"].amount).toBe(1);
  });

  test("a single trip can be cleaned alone", async () => {
    const { root, run } = await setup();
    const lisbon = clone(root.trips.lisbon);
    delete root.expenses.lisbon;
    expect(await run({ tripId: "porto" })).toEqual({ removed: 2, left: 0 });
    expect(root.trips.lisbon).toEqual(lisbon);
    await expect(run({ tripId: "typo" })).rejects.toThrow(/typo/);
  });

  test("backs up the whole database first, and the restore file undoes it", async () => {
    const { root, db, events, saved, run } = await setup();
    const before = clone(root);
    await run({ batchSize: 3 });
    expect(events).toEqual(["backup", "update", "update", "update"]);
    expect(saved.database).toEqual(before);
    await db.update(saved.restore);
    expect(root).toEqual(before);
  });

  test("without a yes, or if the backup fails, nothing is removed", async () => {
    const { updates, run } = await setup();
    expect(await run({ confirm: async () => false })).toEqual({ removed: 0, left: 8 });
    const saveBackup = () => {
      throw new Error("disk full");
    };
    await expect(run({ saveBackup })).rejects.toThrow("disk full");
    expect(updates).toEqual([]);
  });

  test("writes in batches with a pause in between", async () => {
    const { updates, run } = await setup();
    const pauses: number[] = [];
    await run({ batchSize: 3, delayMs: 7, wait: async (ms: number) => pauses.push(ms) });
    expect(updates.map((u) => Object.keys(u).length)).toEqual([3, 3, 2]);
    expect(pauses).toEqual([7, 7]);
  });

  test("something that is no Expense is reported and stays", async () => {
    const { root, lines, run } = await setup();
    root.trips.porto.alice.expenses.stray = "text";
    expect(await run()).toEqual({ removed: 8, left: 0 });
    expect(root.trips.porto.alice.expenses).toEqual({ stray: "text" });
    expect(lines).toContainEqual(
      expect.stringMatching(/trips\/porto\/alice\/expenses\/stray/)
    );
  });

  test("an update that did not arrive is counted as left", async () => {
    const { db, run } = await setup();
    db.update = async () => undefined;
    expect(await run()).toEqual({ removed: 0, left: 8 });
  });
});
