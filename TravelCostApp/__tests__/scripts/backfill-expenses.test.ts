/**
 * The backfill of Expenses into their own node (#405), and what a device then
 * shows: the same Expenses, Splits, Balances and Trip total spent as before.
 */
import { createFakeRtdb } from "../fixtures/fake-rtdb";

const mockDb: { current: ReturnType<typeof createFakeRtdb> | null } = {
  current: null,
};
jest.mock("axios", () => {
  const proxy: any = {
    defaults: {},
    interceptors: { request: { use: () => 0 }, response: { use: () => 0 } },
  };
  for (const m of ["get", "patch", "put", "post", "delete"]) {
    proxy[m] = (...a: any[]) => mockDb.current!.axiosImpl[m](...a);
  }
  return { __esModule: true, default: proxy, ...proxy };
});
jest.mock("../../util/firebase-auth", () => ({
  getValidIdToken: async () => "tok",
}));

import { sumForTrip } from "../../util/expenseTotals";
import { fetchExpensesWithUIDs } from "../../util/http";
import { rollupOpenBalances } from "../../util/split";
import type { ExpenseData } from "../../util/expense";

const { runBackfill } = require("../../scripts/backfill-expenses");

const TRIP = "trip-1";
const DAY = "2026-01-15T12:00:00.000Z";
const T0 = 1_768_000_000_000;

const stored = (overrides: Record<string, unknown> = {}) => ({
  uid: "alice",
  description: "Dinner",
  amount: 90,
  calcAmount: 90,
  currency: "EUR",
  category: "food",
  categoryString: "Food",
  date: DAY,
  startDate: DAY,
  endDate: DAY,
  whoPaid: "Alice",
  splitType: "EQUAL",
  splitList: [
    { userName: "Alice", amount: 45 },
    { userName: "Bob", amount: 45 },
  ],
  editedTimestamp: String(T0),
  serverTimestamp: T0,
  ...overrides,
});

const ledger = () => ({
  alice: {
    dinner: stored(),
    taxi: stored({ amount: 110, calcAmount: 100, currency: "USD" }),
    deleted: stored({ isDeleted: true, serverTimestamp: T0 + 5 }),
    paid: stored({ paidBack: "paid" }),
    ranged1: stored({ rangeId: "r", duplOrSplit: 2, calcAmount: 30 }),
    ranged2: stored({ rangeId: "r", duplOrSplit: 2, calcAmount: 60 }),
  },
  bob: {
    // From before serverTimestamp and before `paidBack` was renamed.
    oldest: (({ serverTimestamp, ...rest }) => rest)(
      stored({ uid: "bob", whoPaid: "Bob", isPaid: "paid" })
    ),
    zero: stored({ uid: "bob", whoPaid: "Bob", amount: 20, serverTimestamp: 0 }),
  },
});

const tripWith = (expenses: Record<string, object>) => ({
  tripName: "Lisbon",
  members: { alice: true, bob: true },
  travellers: { alice: { uid: "alice", userName: "Alice" } },
  categories: { "-k": "[]" },
  ...Object.fromEntries(
    Object.entries(expenses).map(([uid, own]) => [uid, { expenses: own }])
  ),
});

function setup() {
  mockDb.current = createFakeRtdb({
    trips: { [TRIP]: tripWith(ledger()), "trip-2": tripWith({ alice: { e: stored() } }) },
  });
  const { root, axiosImpl } = mockDb.current;
  const updates: Record<string, unknown>[] = [];
  const lines: string[] = [];
  const db = {
    // A copy, as over the network.
    get: async (path: string) =>
      JSON.parse(
        JSON.stringify((await axiosImpl.get(`https://db/${path}.json`)).data)
      ),
    update: async (update: Record<string, unknown>) => {
      updates.push(update);
      await axiosImpl.patch("https://db/.json", update);
    },
  };
  const run = (options = {}) =>
    runBackfill(db, { delayMs: 0, log: (l: string) => lines.push(l), ...options });
  return { root, db, updates, lines, run };
}

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value));
const byId = (expenses: ExpenseData[]) =>
  [...expenses].sort((a, b) => (a.id! < b.id! ? -1 : 1));

async function whatADeviceShows() {
  const expenses = byId(
    await fetchExpensesWithUIDs(TRIP, ["alice", "bob"], false)
  );
  const active = expenses.filter((e) => !e.isDeleted);
  return {
    expenses,
    splits: active.map((e) => [e.id, e.splitList]),
    balances: rollupOpenBalances(active, "EUR", 0),
    totalSpent: sumForTrip(expenses),
  };
}

describe("backfill of Expenses", () => {
  test("copies every Expense unchanged and leaves the trips alone", async () => {
    const { root, run } = setup();
    const tripsBefore = clone(root.trips);
    const { copied, left } = await run();
    expect(root.expenses[TRIP]).toEqual(ledger());
    expect(root.expenses["trip-2"]).toEqual({ alice: { e: stored() } });
    expect(root.trips).toEqual(tripsBefore);
    expect([copied, left]).toEqual([9, 0]);
  });

  test("a dry run counts per trip and writes nothing", async () => {
    const { root, updates, lines, run } = setup();
    const { copied, left } = await run({ dryRun: true });
    expect(updates).toEqual([]);
    expect(root.expenses).toBeUndefined();
    expect([copied, left]).toEqual([0, 9]);
    expect(lines).toContainEqual(
      expect.stringMatching(/^trip-1: 8 Expenses, 0 copied before, 8 to copy/)
    );
    expect(lines).toContainEqual(
      expect.stringMatching(/^trip-2: 1 Expenses, 0 copied before, 1 to copy/)
    );
  });

  test("tells how many Expenses old app versions changed lately", async () => {
    const { root, lines, run } = setup();
    await run();
    const lately = Date.now() - 1000;
    const { alice, bob } = root.trips[TRIP];
    alice.expenses.bus = stored({ serverTimestamp: lately });
    alice.expenses.taxi = { ...alice.expenses.taxi, isDeleted: true, serverTimestamp: lately };
    bob.expenses.tram = stored({ uid: "bob", serverTimestamp: lately });
    bob.expenses.longAgo = stored({ uid: "bob" });
    await run({ dryRun: true });
    expect(lines.at(-1)).toMatch(/last 14 days.*: 3 Expenses \(1 deleted\) of 2 Travellers/);
    await run();
    await run({ dryRun: true });
    expect(lines.at(-1)).toMatch(/last 14 days.*: 0 Expenses/);
  });

  test("a single trip can be copied alone", async () => {
    const { root, run } = setup();
    await run({ tripId: TRIP });
    expect(Object.keys(root.expenses)).toEqual([TRIP]);
    await expect(run({ tripId: "typo" })).rejects.toThrow(/typo/);
  });

  test("a second run changes nothing", async () => {
    const { updates, run } = setup();
    await run();
    const first = updates.length;
    expect((await run()).copied).toBe(0);
    expect(updates).toHaveLength(first);
  });

  test("a later run copies only what an old app version changed since", async () => {
    const { root, updates, run } = setup();
    await run();
    updates.length = 0;
    const { expenses } = root.trips[TRIP].alice;
    expenses.dinner = stored({ amount: 80, serverTimestamp: T0 + 100 });
    expenses.taxi = { ...expenses.taxi, isDeleted: true, serverTimestamp: T0 + 100 };
    expenses.bus = stored({ serverTimestamp: T0 + 100 });
    await run();
    expect(Object.keys(Object.assign({}, ...updates)).sort()).toEqual([
      "expenses/trip-1/alice/bus",
      "expenses/trip-1/alice/dinner",
      "expenses/trip-1/alice/taxi",
    ]);
    expect(root.expenses[TRIP].alice).toEqual(expenses);
  });

  test("a newer copy is kept and reported, also one no longer in the trip", async () => {
    const { root, lines, run } = setup();
    await run();
    const newer = stored({ amount: 1, serverTimestamp: T0 + 100 });
    root.expenses[TRIP].alice.dinner = newer;
    delete root.trips[TRIP].alice.expenses.taxi;
    lines.length = 0;
    expect((await run()).copied).toBe(0);
    expect(root.expenses[TRIP].alice.dinner).toEqual(newer);
    expect(root.expenses[TRIP].alice.taxi).toBeDefined();
    expect(lines).toContainEqual(
      expect.stringMatching(
        /^trip-1: 7 Expenses, .*1 newer in the own node, 1 only in the own node/
      )
    );
  });

  test("a fragment in the trip changes the copy but does not replace it", async () => {
    const { root, run } = setup();
    await run();
    // Erased by an app version from before soft deletes, then deleted again.
    root.trips[TRIP].alice.expenses.dinner = {
      isDeleted: true,
      serverTimestamp: T0 + 100,
    };
    await run();
    expect(root.expenses[TRIP].alice.dinner).toEqual(
      stored({ isDeleted: true, serverTimestamp: T0 + 100 })
    );
    expect((await run()).copied).toBe(0);
  });

  test("removes the copies of a trip deleted by an old app version or during the run", async () => {
    const { root, db, updates, lines, run } = setup();
    await run({ tripId: "trip-2" });
    delete root.trips["trip-2"];
    await run({ dryRun: true });
    expect(root.expenses["trip-2"]).toBeDefined();
    expect(lines).toContain("trip-2: deleted, its copies are to be removed");

    const realUpdate = db.update;
    db.update = async (update) => {
      db.update = realUpdate;
      delete root.trips[TRIP];
      await realUpdate(update);
    };
    expect(await run()).toMatchObject({ left: 0 });
    expect(root.expenses).toEqual({});

    // Never on the word of one download.
    root.trips[TRIP] = tripWith(ledger());
    await run();
    updates.length = 0;
    const realGet = db.get;
    db.get = async (path: string) => (path === "trips" ? null : realGet(path));
    await run();
    expect(updates).toEqual([]);
    expect(root.expenses[TRIP]).toEqual(ledger());
  });

  test("a change made while it runs is not left overwritten by the older copy", async () => {
    const { root, db, run } = setup();
    const changed = stored({ amount: 80, serverTimestamp: T0 + 100 });
    const realUpdate = db.update;
    db.update = async (update) => {
      db.update = realUpdate;
      // The app writes both places after the script has read them.
      root.trips[TRIP].alice.expenses.dinner = clone(changed);
      await realUpdate(update);
    };
    const { left } = await run();
    expect(root.expenses[TRIP].alice.dinner).toEqual(changed);
    expect(left).toBe(0);
  });

  test("writes in batches with a pause in between", async () => {
    const { updates, run } = setup();
    const pauses: number[] = [];
    await run({ batchSize: 4, delayMs: 7, wait: async (ms: number) => pauses.push(ms) });
    expect(updates.map((u) => Object.keys(u).length)).toEqual([4, 4, 1]);
    expect(pauses).toEqual([7, 7]);
  });
});

describe("a device after the backfill", () => {
  test("shows the same Expenses, Splits, Balances and Trip total spent", async () => {
    const { root, run } = setup();
    const before = await whatADeviceShows();
    expect(before.expenses).toHaveLength(8);
    expect(before.balances).not.toHaveLength(0);

    await run();
    expect(await whatADeviceShows()).toEqual(before);

    // The copy alone is complete too, for the day the trips lose theirs.
    for (const uid of ["alice", "bob"]) delete root.trips[TRIP][uid];
    expect(await whatADeviceShows()).toEqual(before);
  });
});
