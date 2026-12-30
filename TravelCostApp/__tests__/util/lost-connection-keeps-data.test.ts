// The travellers request fails while everything else works: nothing on the
// device or in the database may be replaced or deleted because of it.
import { createFakeRtdb, makeTrip } from "../fixtures/fake-rtdb";
import {
  activateTrip,
  canStartFromSavedTrip,
  TripNotFoundError,
} from "../../util/activate-trip";
import { AuthFailureError } from "../../util/auth-failure";
import { getAllExpensesData } from "../../util/expense";
import * as http from "../../util/http";
import { leaveTrip } from "../../util/leave-trip";
import type { TripData } from "../../types/trip";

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
  proxy.create = () => proxy;
  return { __esModule: true, default: proxy, ...proxy };
});
jest.mock("../../util/firebase-auth", () => ({
  getValidIdToken: async () => "tok",
}));
jest.mock("../../util/error", () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock("../../store/mmkv", () => {
  const storage = new Map<string, string>();
  return {
    ...jest.requireActual("../../store/mmkv-keys"),
    getMMKVString: (k: string) => storage.get(k) ?? "",
    setMMKVString: (k: string, v: string) => storage.set(k, v),
    getMMKVObject: (k: string) =>
      storage.has(k) ? JSON.parse(storage.get(k)!) : null,
    setMMKVObject: (k: string, v: unknown) => storage.set(k, JSON.stringify(v)),
  };
});

const TRIP = "trip1";
const ME = "me";
const FRIEND = "friend";

function activateDeps() {
  return {
    uid: ME,
    fetchTrip: async (): Promise<TripData> => ({
      tripid: TRIP, tripName: "Big", tripCurrency: "EUR",
      totalBudget: "1000", dailyBudget: "10",
    }),
    getTravellers: http.getTravellers,
    getAllExpenses: http.getAllExpenses,
    updateUser: async () => undefined,
    secureStoreGetItem: async () => TRIP,
    secureStoreSetItem: async () => undefined,
    setCurrentTrip: jest.fn(async () => undefined),
    saveTripDataInStorage: jest.fn(async () => undefined),
    saveTravellersInStorage: jest.fn(async () => undefined),
    setExpenses: jest.fn(),
    setExpensesCache: jest.fn(),
    setFreshlyCreatedTo: () => undefined,
  };
}

describe("when the travellers request fails", () => {
  beforeEach(() => {
    mockDb.current = createFakeRtdb({
      trips: { [TRIP]: makeTrip({ uids: [ME, FRIEND], expensesPerUid: 3 }) },
      users: { [ME]: { tripHistory: [TRIP, "trip2"] } },
    });
    const realGet = mockDb.current.axiosImpl.get;
    mockDb.current.axiosImpl.get = async (url: string) => {
      if (url.includes(`/${TRIP}/travellers.json`)) throw new Error("timeout");
      return realGet(url);
    };
  });

  it("a full download fails and leaves ledger, roster and trip as they are", async () => {
    const deps = activateDeps();
    await expect(activateTrip(TRIP, deps)).rejects.toThrow("timeout");

    expect(deps.setExpenses).not.toHaveBeenCalled();
    expect(deps.setExpensesCache).not.toHaveBeenCalled();
    expect(deps.saveTravellersInStorage).not.toHaveBeenCalled();
    expect(deps.setCurrentTrip).not.toHaveBeenCalled();
  });

  it("no empty ledger is kept as the trip's copy for the day", async () => {
    await expect(getAllExpensesData(TRIP)).rejects.toThrow("timeout");
  });

  it("leaving a shared trip does not delete it for everyone", async () => {
    await expect(
      leaveTrip(TRIP, {
        uid: ME,
        tripHistory: [TRIP, "trip2"],
        activeTripId: "trip2",
        getTravellers: http.getTravellers,
        removeFromTripHistoryLocal: jest.fn(),
        restoreTripHistoryLocal: jest.fn(),
      })
    ).rejects.toThrow("timeout");
    expect(mockDb.current!.root.trips[TRIP]).toBeDefined();
  });
});

describe("canStartFromSavedTrip", () => {
  const saved = { tripid: TRIP } as TripData;

  it("goes on with the saved trip after a dropped request", () => {
    expect(canStartFromSavedTrip(new Error("timeout"), saved, TRIP)).toBe(true);
  });

  it.each([
    ["the sign-in was refused", new AuthFailureError("fetchTrip"), saved],
    ["the trip is gone", new TripNotFoundError(TRIP), saved],
    ["nothing is saved", new Error("timeout"), null],
    ["another trip is saved", new Error("timeout"), { tripid: "x" } as TripData],
  ])("does not when %s", (_case, error, savedTrip) => {
    expect(canStartFromSavedTrip(error, savedTrip, TRIP)).toBe(false);
  });
});
