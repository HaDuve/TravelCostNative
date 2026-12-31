// Several devices against one in-memory Realtime Database. Each device gets its
// own module registry, so its storage and in-memory state are its own.
import { createFakeRtdb, makeTrip } from "../fixtures/fake-rtdb";
import type { ExpenseData } from "../../util/expense";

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
const POLL_MS = 5_000;
const MINUTE = 60_000;

function startDevice() {
  let http: any, mmkv: any, fetchAndSetExpenses: any;
  let mergeExpenseLists: any, expensesReducer: any;
  jest.isolateModules(() => {
    http = require("../../util/http");
    mmkv = require("../../store/mmkv");
    ({
      fetchAndSetExpenses,
    } = require("../../components/ExpensesOutput/RecentExpensesUtil"));
    ({
      mergeExpenseLists,
      expensesReducer,
    } = require("../../store/expenses-context"));
  });
  let ledger: ExpenseData[] = [];
  const expensesCtx = {
    setIsSyncing: jest.fn(),
    mergeExpenses: (next: ExpenseData[]) => {
      ledger = mergeExpenseLists(ledger, next);
    },
  };
  return {
    http,
    mmkv,
    shows: (description: string) =>
      ledger.some((e) => e.description === description && !e.isDeleted),
    /** App start: activateTrip downloads the full ledger. */
    async start() {
      ledger = await http.getAllExpenses(TRIP, ME, false);
    },
    /** One tick of RecentExpenses.getExpenses. */
    async poll() {
      if (!(await http.fetchTravelerIsTouched(TRIP, ME))) return;
      await fetchAndSetExpenses(
        false, true, jest.fn(), jest.fn(), expensesCtx, TRIP, ME
      );
    },
    async add(uid: string, description: string): Promise<string> {
      const id = await http.storeExpense(TRIP, uid, expense(uid, description));
      await http.touchAllTravelers(TRIP, true);
      return id;
    },
    /** Shows the edit at once, as the app does; `send` writes it. */
    edit(uid: string, id: string, description: string) {
      const data = { ...expense(uid, description), editedTimestamp: Date.now() };
      ledger = expensesReducer(ledger, { type: "UPDATE", payload: { id, data } });
      return {
        send: async () => {
          await http.updateExpense(TRIP, uid, id, data);
          await http.touchAllTravelers(TRIP, true);
        },
      };
    },
  };
}

type Device = ReturnType<typeof startDevice>;

function expense(uid: string, description: string) {
  return {
    amount: 1, calcAmount: 1, date: new Date(), startDate: new Date(),
    endDate: new Date(), description, uid, whoPaid: uid, splitList: [],
  };
}

async function pollFor(ms: number, ...devices: Device[]) {
  for (let elapsed = 0; elapsed < ms; elapsed += POLL_MS) {
    jest.advanceTimersByTime(POLL_MS);
    for (const device of devices) await device.poll();
  }
}

/** Runs `action` on a device whose clock is wrong by `aheadBy`. */
async function withDeviceClock<T>(aheadBy: number, action: () => Promise<T>) {
  const { clock } = mockDb.current!;
  const realNow = Date.now();
  clock.deviceAheadBy = aheadBy;
  jest.setSystemTime(realNow + aheadBy);
  try {
    return await action();
  } finally {
    clock.deviceAheadBy = 0;
    jest.setSystemTime(realNow);
  }
}

/** Every download of Expenses takes `ms` to arrive. */
function slowDownloads(ms: number) {
  const db = mockDb.current!;
  const realGet = db.axiosImpl.get;
  db.axiosImpl.get = async (url: string) => {
    const response = await realGet(url);
    if (url.includes("/expenses")) jest.setSystemTime(Date.now() + ms);
    return response;
  };
}

/** Makes one Traveller's Expenses unreachable until the returned call. */
function failDownloadsOf(uid: string) {
  const db = mockDb.current!;
  const realGet = db.axiosImpl.get;
  db.axiosImpl.get = async (url: string) => {
    if (url.includes(`/${uid}/expenses`)) throw new Error("timeout");
    return realGet(url);
  };
  return () => {
    db.axiosImpl.get = realGet;
  };
}

describe("sync between devices", () => {
  let phone: Device, mac: Device, friendsPhone: Device;

  beforeEach(async () => {
    jest.useFakeTimers({ now: new Date("2026-12-30T04:00:00Z") });
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    mockDb.current = createFakeRtdb({
      trips: { [TRIP]: makeTrip({ uids: [ME, FRIEND], expensesPerUid: 3 }) },
    });
    [phone, mac, friendsPhone] = [startDevice(), startDevice(), startDevice()];
    await phone.start();
    await mac.start();
    await pollFor(MINUTE, phone, mac);
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it("another Traveller's Expense reaches all devices of a User", async () => {
    await friendsPhone.add(FRIEND, "Dinner");
    await pollFor(POLL_MS, phone, mac);
    expect([phone.shows("Dinner"), mac.shows("Dinner")]).toEqual([true, true]);
  });

  it("an Expense added on one device reaches the User's other device", async () => {
    await phone.add(ME, "Taxi");
    await pollFor(POLL_MS, phone, mac);
    expect(mac.shows("Taxi")).toBe(true);
  });

  it("an Expense deleted on one device disappears on the other", async () => {
    const id = await phone.add(ME, "Taxi");
    await pollFor(POLL_MS, phone, mac);
    await phone.http.deleteExpense(TRIP, ME, id);
    await phone.http.touchAllTravelers(TRIP, true);
    await pollFor(POLL_MS, phone, mac);
    expect(mac.shows("Taxi")).toBe(false);
  });

  it("a device that was away catches up on everything it missed", async () => {
    await friendsPhone.add(FRIEND, "Breakfast");
    await pollFor(MINUTE, phone);
    await friendsPhone.add(FRIEND, "Lunch");
    await pollFor(20 * MINUTE, phone);
    await mac.poll();
    expect([mac.shows("Breakfast"), mac.shows("Lunch")]).toEqual([true, true]);
  });

  it("a writer with a fast clock does not hide later Expenses", async () => {
    const realNow = Date.now();
    // An app version that still writes its own clock's time.
    mockDb.current!.root.trips[TRIP][FRIEND].expenses["-fast"] = {
      ...expense(FRIEND, "Fast clock"),
      serverTimestamp: realNow + 60 * MINUTE,
    };
    await friendsPhone.http.touchAllTravelers(TRIP, true);
    await pollFor(POLL_MS, phone);
    await friendsPhone.add(FRIEND, "Normal clock");
    await pollFor(POLL_MS, phone);
    expect(phone.shows("Normal clock")).toBe(true);
  });

  it("a device with a fast clock still gets edits made after its own", async () => {
    const id = await friendsPhone.add(ME, "Taxi");
    await pollFor(POLL_MS, phone, friendsPhone);
    await withDeviceClock(120 * MINUTE, () =>
      phone.edit(ME, id, "Taxi to the airport").send()
    );
    jest.advanceTimersByTime(10 * MINUTE);
    await friendsPhone.edit(ME, id, "Shared taxi").send();
    await withDeviceClock(120 * MINUTE, () => phone.poll());
    expect(phone.shows("Shared taxi")).toBe(true);
  });

  it("a device with a slow clock keeps its own newer edit until it is sent", async () => {
    const id = await friendsPhone.add(ME, "Taxi");
    await pollFor(POLL_MS, phone, friendsPhone);
    await friendsPhone.edit(ME, id, "Shared taxi").send();
    jest.advanceTimersByTime(10 * MINUTE);
    await withDeviceClock(-120 * MINUTE, async () => {
      const edit = phone.edit(ME, id, "Taxi to the airport");
      await phone.poll();
      expect(phone.shows("Taxi to the airport")).toBe(true);
      await edit.send();
    });
    await pollFor(POLL_MS, phone, mac);
    expect(phone.shows("Taxi to the airport")).toBe(true);
    expect(mac.shows("Taxi to the airport")).toBe(true);
  });

  it("a slow download does not undo an edit made right after saving", async () => {
    const id = await phone.add(ME, "Taxi");
    await pollFor(POLL_MS, phone);
    await phone.http.touchAllTravelers(TRIP, true);
    phone.edit(ME, id, "Taxi to the airport");
    slowDownloads(15_000);
    await phone.poll();
    expect(phone.shows("Taxi to the airport")).toBe(true);
  });

  it("a failed download of one Traveller is caught up within a minute", async () => {
    await friendsPhone.add(FRIEND, "Dinner");
    await pollFor(MINUTE);
    await friendsPhone.add(ME, "Newer");
    const recover = failDownloadsOf(FRIEND);
    await pollFor(POLL_MS, phone);
    recover();
    await pollFor(MINUTE, phone);
    expect([phone.shows("Newer"), phone.shows("Dinner")]).toEqual([true, true]);
  });

  it("a change nobody announced arrives within a few minutes", async () => {
    // An app version without touchedAt, whose flag the phone already cleared.
    await friendsPhone.http.storeExpense(TRIP, FRIEND, expense(FRIEND, "Old app"));
    await pollFor(6 * MINUTE, mac);
    expect(mac.shows("Old app")).toBe(true);
  });

  it("a device updating from the single per-trip timestamp downloads in full", async () => {
    mac.mmkv.setMMKVString(`lastFetch_${TRIP}`, String(Date.now()));
    await friendsPhone.http.touchAllTravelers(TRIP, true);
    const calls = mockDb.current!.meter.byKind;
    const fullBefore = calls["trips/$trip/$uid/expenses"].calls;
    await pollFor(POLL_MS, mac);
    expect(calls["trips/$trip/$uid/expenses"].calls).toBe(fullBefore + 2);
  });

  it("idle polling downloads no Expenses between checks", async () => {
    const calls = mockDb.current!.meter.byKind;
    const delta = () => calls["trips/$trip/$uid/expenses?delta"]?.calls ?? 0;
    const before = delta();
    await pollFor(30 * MINUTE, phone);
    // two Travellers, one check every 5 minutes
    expect(delta() - before).toBeLessThanOrEqual(12);
  });
});
