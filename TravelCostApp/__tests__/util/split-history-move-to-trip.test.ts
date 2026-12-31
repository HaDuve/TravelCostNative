/**
 * Moving Expenses to another Trip changes both Split Summaries, so both Trips
 * get a history entry: "deleted" where they were, "added" where they went.
 */
jest.mock("react-native-toast-message", () => ({ show: jest.fn(), hide: jest.fn() }));
jest.mock("@react-native-community/netinfo", () => ({
  fetch: jest.fn(async () => ({ isConnected: true })),
}));
jest.mock("expo-device", () => ({ isDevice: true }));
jest.mock("../../util/connectionSpeed", () => ({
  isConnectionFastEnough: jest.fn(async () => ({ isFastEnough: true })),
}));
jest.mock("../../util/active-trip-id", () => ({
  getActiveTripId: jest.fn(async () => "trip-from"),
}));
jest.mock("../../util/error", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("../../util/http", () => ({
  storeExpenseWithId: jest.fn(async (_t, _u, id) => id),
  deleteExpense: jest.fn(async () => undefined),
  appendSplitHistoryEntry: jest.fn(async () => undefined),
  touchAllTravelers: jest.fn(async () => {}),
  fetchTrip: jest.fn(),
}));

const mockStore: Record<string, unknown> = {};
jest.mock("../../store/mmkv", () => ({
  ...jest.requireActual("../../store/mmkv-keys"),
  getMMKVObject: jest.fn((key: string) => mockStore[key] ?? null),
  setMMKVObject: jest.fn((key: string, value: unknown) => {
    mockStore[key] = value;
  }),
}));

import { setMMKVObject } from "../../store/mmkv";
import { getActiveTripId } from "../../util/active-trip-id";
import { isConnectionFastEnough } from "../../util/connectionSpeed";
import {
  appendSplitHistoryEntry,
  deleteExpense,
  fetchTrip,
  storeExpenseWithId,
  touchAllTravelers,
} from "../../util/http";
import { moveExpensesToTrip } from "../../util/move-expenses";
import { sendOfflineQueue } from "../../util/offline-queue";
import type { SplitHistoryEntry } from "../../util/split-history";
import type { ExpenseData } from "../../util/expense";
import {
  addExpense,
  addRangedExpense,
  buildExpense,
  computeSplitSummary,
  expenseCtxFor,
  makeTrip,
  resetHarnessIds,
  type SplitSummaryTrip,
} from "../fixtures/split-summary";

const author = { uid: "u1", userName: "Alice" };
const day = (d: number) => new Date(2026, 0, d, 12);

const append = appendSplitHistoryEntry as jest.Mock;
const store = storeExpenseWithId as jest.Mock;
const entriesOf = (tripid: string): SplitHistoryEntry[] =>
  append.mock.calls.filter(([id]) => id === tripid).map(([, entry]) => entry);

let from: SplitSummaryTrip;

const add = (overrides: Partial<ExpenseData>) =>
  addExpense(from, buildExpense(from, overrides));

const move = (expenses: ExpenseData[], isOnline = true) =>
  moveExpensesToTrip({
    expenses,
    fromTripid: "trip-from",
    toTripid: "trip-to",
    isOnline,
    expenseCtx: expenseCtxFor(from),
    history: {
      tripCurrency: from.tripCurrency,
      isPaidTimestamp: from.isPaidTimestamp,
      author,
    },
  });

beforeEach(() => {
  jest.clearAllMocks();
  resetHarnessIds();
  Object.keys(mockStore).forEach((k) => delete mockStore[k]);
  (isConnectionFastEnough as jest.Mock).mockResolvedValue({ isFastEnough: true });
  (fetchTrip as jest.Mock).mockResolvedValue({ tripCurrency: "EUR" });
  (getActiveTripId as jest.Mock).mockResolvedValue("trip-from");
  (touchAllTravelers as jest.Mock).mockResolvedValue(undefined);
  append.mockResolvedValue(undefined);
  store.mockImplementation(async (_t, _u, id) => id);
  from = makeTrip(["Alice", "Bob"]);
});

describe("moving Expenses to another Trip", () => {
  it("writes one entry on each Trip, with opposite Balance changes", async () => {
    const [dinner] = add({ amount: 100, description: "Dinner" });

    expect(await move([dinner])).toEqual({ failed: 0 });

    expect(entriesOf("trip-from")).toHaveLength(1);
    expect(entriesOf("trip-from")[0]).toMatchObject({
      kind: "deleted",
      description: "Dinner",
      byUid: "u1",
      byName: "Alice",
      balanceChanges: [
        { userName: "Bob", amount: 50 },
        { userName: "Alice", amount: -50 },
      ],
    });
    expect(entriesOf("trip-to")).toHaveLength(1);
    expect(entriesOf("trip-to")[0]).toMatchObject({
      kind: "added",
      description: "Dinner",
      byUid: "u1",
      balanceChanges: [
        { userName: "Alice", amount: 50 },
        { userName: "Bob", amount: -50 },
      ],
    });
  });

  it("moves the Expense itself: stored on the new Trip, gone from the old one", async () => {
    const [dinner, taxi] = [
      ...add({ amount: 100, description: "Dinner" }),
      ...add({ amount: 20, description: "Taxi" }),
    ];

    await move([dinner]);

    const [tripid, uid, newId, stored] = store.mock.calls[0];
    expect([tripid, uid, stored.description]).toEqual(["trip-to", "u1", "Dinner"]);
    expect(newId).not.toBe(dinner.id);
    expect(deleteExpense).toHaveBeenCalledWith("trip-from", "u1", dinner.id);
    expect(expenseCtxFor(from).expenses.map((e) => e.id)).toEqual([taxi.id]);
    expect(computeSplitSummary(from).balances).toEqual([
      { from: "Bob", to: "Alice", amount: 10 },
    ]);
    expect((touchAllTravelers as jest.Mock).mock.calls.map(([id]) => id).sort()).toEqual([
      "trip-from",
      "trip-to",
    ]);
  });

  it("writes one entry per moved Expense", async () => {
    const dinner = add({ amount: 100, description: "Dinner" });
    const taxi = add({ amount: 20, description: "Taxi" });

    await move([...dinner, ...taxi]);

    for (const tripid of ["trip-from", "trip-to"]) {
      expect(entriesOf(tripid).map((e) => e.description)).toEqual(["Dinner", "Taxi"]);
    }
  });

  it("groups the moved days of a Ranged expense into one entry per Trip", async () => {
    // Every day carries the start and end of the whole range.
    const hostel = addRangedExpense(
      from,
      { amount: 30, description: "Hostel" },
      day(1),
      day(3)
    );

    await move(hostel.slice(0, 2));

    const range = { rangeId: "r1", startDate: "2026-01-01", endDate: "2026-01-03" };
    for (const [tripid, alice] of [["trip-from", -30], ["trip-to", 30]] as const) {
      const entries = entriesOf(tripid);
      expect(entries).toHaveLength(1);
      expect(entries[0].range).toEqual(range);
      expect(entries[0].days?.map((d) => d.date)).toEqual(["2026-01-01", "2026-01-02"]);
      expect(entries[0].balanceChanges).toContainEqual({ userName: "Alice", amount: alice });
    }
    expect(store.mock.calls.map((call) => call[3].date)).toEqual([
      hostel[0].date,
      hostel[1].date,
    ]);
  });

  it("writes no entry where the Split Summary does not change", async () => {
    const [snack] = add({ amount: 5, splitType: "SELF", splitList: [] });

    await move([snack]);

    expect(store).toHaveBeenCalledTimes(1);
    expect(append).not.toHaveBeenCalled();
  });

  it("follows each Trip's own Settlement", async () => {
    const [dinner] = add({ amount: 100, editedTimestamp: 1_000 });
    // Settled after the Expense: it counts as Paid back on the new Trip.
    (fetchTrip as jest.Mock).mockResolvedValue({
      tripCurrency: "EUR",
      isPaidTimestamp: 2_000,
    });

    await move([dinner]);

    expect(entriesOf("trip-from")).toHaveLength(1);
    expect(entriesOf("trip-to")).toHaveLength(0);
  });

  it("uses the new Trip's currency", async () => {
    (fetchTrip as jest.Mock).mockResolvedValue({ tripCurrency: "THB" });
    const [dinner] = add({ amount: 100 });

    await move([dinner]);

    expect(entriesOf("trip-from")[0].tripCurrency).toBe("EUR");
    expect(entriesOf("trip-to")[0].tripCurrency).toBe("THB");
  });

  it("offline: both entries wait in the queue and are sent once with the move", async () => {
    (isConnectionFastEnough as jest.Mock).mockResolvedValue({ isFastEnough: false });
    mockStore["trip_trip-to"] = { tripCurrency: "EUR" };
    const [dinner] = add({ amount: 100, description: "Dinner" });

    expect(await move([dinner], false)).toEqual({ failed: 0 });

    expect(fetchTrip).not.toHaveBeenCalled();
    expect(append).not.toHaveBeenCalled();
    expect(expenseCtxFor(from).expenses).toEqual([]);

    (isConnectionFastEnough as jest.Mock).mockResolvedValue({ isFastEnough: true });
    await sendOfflineQueue(false, jest.fn());

    expect(store.mock.calls.map(([tripid]) => tripid)).toEqual(["trip-to"]);
    expect(entriesOf("trip-from").map((e) => e.kind)).toEqual(["deleted"]);
    expect(entriesOf("trip-to").map((e) => e.kind)).toEqual(["added"]);
  });

  it.each([
    ["fails", () => Promise.reject(new Error("timeout"))],
    ["finds nothing", () => Promise.resolve(null)],
  ])("still moves the Expense when loading the new Trip %s", async (_label, load) => {
    (fetchTrip as jest.Mock).mockImplementation(load);
    const [dinner] = add({ amount: 100 });

    expect(await move([dinner])).toEqual({ failed: 0 });

    expect(store).toHaveBeenCalledTimes(1);
    expect(entriesOf("trip-from")).toHaveLength(1);
    // Its currency is unknown, so there is nothing truthful to write.
    expect(entriesOf("trip-to")).toHaveLength(0);
  });

  it("does not wait long for the new Trip: a stalled request falls back to the saved copy", async () => {
    jest.useFakeTimers();
    try {
      (fetchTrip as jest.Mock).mockReturnValue(new Promise(() => undefined));
      mockStore["trip_trip-to"] = { tripCurrency: "THB" };
      const [dinner] = add({ amount: 100 });

      const moving = move([dinner]);
      await jest.advanceTimersByTimeAsync(5_000);

      expect(await moving).toEqual({ failed: 0 });
      expect(entriesOf("trip-to")[0].tripCurrency).toBe("THB");
    } finally {
      jest.useRealTimers();
    }
  });

  it("a failed history write never undoes or repeats the move", async () => {
    append.mockRejectedValue(new Error("Network Error"));
    const [dinner] = add({ amount: 100 });

    expect(await move([dinner])).toEqual({ failed: 0 });

    expect(store).toHaveBeenCalledTimes(1);
    expect(deleteExpense).toHaveBeenCalledTimes(1);
    expect(mockStore.offlineQueue).toBeUndefined();
  });

  it("stays with the old Trip when the User switches Trips while it runs", async () => {
    const [dinner] = add({ amount: 100 });
    (getActiveTripId as jest.Mock).mockResolvedValue("trip-other");

    await move([dinner]);

    expect(deleteExpense).toHaveBeenCalledWith("trip-from", "u1", dinner.id);
    expect(entriesOf("trip-from")).toHaveLength(1);
    expect(entriesOf("trip-other")).toHaveLength(0);
  });

  it("reports no failure when only telling the other devices fails", async () => {
    (touchAllTravelers as jest.Mock).mockRejectedValue(new Error("offline"));
    const [dinner] = add({ amount: 100 });

    expect(await move([dinner])).toEqual({ failed: 0 });

    expect(expenseCtxFor(from).expenses).toEqual([]);
  });

  it("carries on with the other Expenses when one cannot be moved", async () => {
    store.mockRejectedValueOnce(new Error("Network Error"));
    (setMMKVObject as jest.Mock).mockImplementationOnce(() => {
      throw new Error("disk full");
    });
    const dinner = add({ amount: 100, description: "Dinner" });
    const taxi = add({ amount: 20, description: "Taxi" });

    expect(await move([...dinner, ...taxi])).toEqual({ failed: 1 });

    expect(expenseCtxFor(from).expenses.map((e) => e.description)).toEqual(["Dinner"]);
    expect(entriesOf("trip-from").map((e) => e.description)).toEqual(["Taxi"]);
    expect(entriesOf("trip-to").map((e) => e.description)).toEqual(["Taxi"]);
  });
});
