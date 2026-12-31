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
jest.mock("react-native-toast-message", () => ({
  show: () => undefined,
  hide: () => undefined,
}));
jest.mock("expo-device", () => ({ isDevice: true }));
jest.mock("@react-native-community/netinfo", () => ({
  fetch: async () => ({ isConnected: true }),
}));
jest.mock("../../util/connectionSpeed", () => ({
  isConnectionFastEnough: async () => ({ isFastEnough: true }),
}));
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
  let http: any, mmkv: any, fetchAndSetExpenses: any, activateTrip: any;
  let sendOfflineQueue: any, savedExpenses: any;
  let mergeExpenseLists: any, expensesReducer: any;
  jest.isolateModules(() => {
    http = require("../../util/http");
    mmkv = require("../../store/mmkv");
    ({
      fetchAndSetExpenses,
    } = require("../../components/ExpensesOutput/RecentExpensesUtil"));
    ({ activateTrip } = require("../../util/activate-trip"));
    ({ sendOfflineQueue } = require("../../util/offline-queue"));
    savedExpenses = require("../../util/saved-expenses");
    ({
      mergeExpenseLists,
      expensesReducer,
    } = require("../../store/expenses-context"));
  });
  let ledger: ExpenseData[] = [];
  const dispatch = (type: string, payload: unknown) => {
    ledger = expensesReducer(ledger, { type, payload });
  };
  // As ExpensesContextProvider does.
  const applyLatestSave = (id: string) => {
    const saved = savedExpenses.latestSaveOf(id);
    if (saved) dispatch("SAVED", saved);
  };
  savedExpenses.setSavedExpenseListener(applyLatestSave);
  const announce = () => http.touchAllTravelers(TRIP, true);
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
    serverTimestampOf: (id: string) =>
      ledger.find((e) => e.id === id)?.serverTimestamp,
    /** App start, or "Synchronize all data": the full ledger. */
    async start(overrides: Record<string, unknown> = {}) {
      const noop = async () => undefined;
      await activateTrip(TRIP, {
        uid: ME,
        previousTripSnapshot: {},
        previousExpensesSnapshot: ledger,
        fetchTrip: http.fetchTrip,
        getTravellers: http.getTravellers,
        getAllExpenses: http.getAllExpenses,
        updateUser: noop,
        secureStoreGetItem: async () => TRIP,
        secureStoreSetItem: noop,
        setCurrentTrip: noop,
        saveTripDataInStorage: noop,
        saveTravellersInStorage: noop,
        setExpenses: (next: ExpenseData[]) => {
          ledger = next;
        },
        setExpensesCache: () => undefined,
        setFreshlyCreatedTo: noop,
        ...overrides,
      });
    },
    /** One tick of RecentExpenses.getExpenses. */
    async poll() {
      if (!(await http.fetchTravelerIsTouched(TRIP, ME))) return;
      await fetchAndSetExpenses(
        false, true, jest.fn(), jest.fn(), expensesCtx, TRIP, ME
      );
    },
    async add(uid: string, description: string): Promise<string> {
      const id = newId();
      await http.storeExpenseWithId(TRIP, uid, id, expense(uid, description));
      await http.touchAllTravelers(TRIP, true);
      return id;
    },
    /** Shows the edit at once, as the app does; `send` writes it. */
    edit(uid: string, id: string, description: string) {
      const data = { ...expense(uid, description), editedTimestamp: Date.now() };
      dispatch("UPDATE", { id, data });
      return {
        send: async () => {
          await http.updateExpense(TRIP, uid, id, data);
          await announce();
        },
      };
    },
    async remove(uid: string, id: string) {
      dispatch("DELETE", id);
      await http.deleteExpense(TRIP, uid, id);
      await announce();
    },
    /** Shown only once it is sent, as undoUserExpenseDelete does. */
    async undoRemove(uid: string, id: string) {
      await http.restoreExpense(TRIP, uid, id);
      dispatch("RESTORE", id);
      applyLatestSave(id);
      await announce();
    },
    /** Changes made without a connection, sent when it is back. */
    async sendQueue(items: { type: string; id: string; data?: unknown }[]) {
      mmkv.setMMKVObject(
        mmkv.MMKV_KEYS.OFFLINE_QUEUE,
        items.map(({ type, id, data }) => ({
          type,
          expense: { tripid: TRIP, uid: ME, id, expenseData: data },
        }))
      );
      await sendOfflineQueue(false, () => undefined);
    },
    addOffline(id: string, description: string) {
      const data = {
        ...expense(ME, description),
        id,
        editedTimestamp: Date.now(),
      };
      dispatch("ADD", data);
      return { type: "add", id, data };
    },
  };
}

type Device = ReturnType<typeof startDevice>;

let addedExpenses = 0;
const newId = () => `-added${addedExpenses++}`;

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

const isDownloadOf = (uid: string, url: string) =>
  url.includes(`/${uid}/expenses`) || url.includes(`/expenses/${TRIP}/${uid}.json`);

/** Runs `action` once, 5 s after the database read `uid`'s Expenses and 5 s before they arrive. */
function duringNextDownloadOf(uid: string, action: () => Promise<unknown>) {
  const db = mockDb.current!;
  const realGet = db.axiosImpl.get;
  db.axiosImpl.get = async (url: string) => {
    const response = await realGet(url);
    if (url.includes(`/${uid}/expenses`)) {
      db.axiosImpl.get = realGet;
      jest.setSystemTime(Date.now() + 5_000);
      await action();
      jest.setSystemTime(Date.now() + 5_000);
    }
    return response;
  };
}

/** Makes one Traveller's Expenses unreachable until the returned call. */
function failDownloadsOf(uid: string) {
  const db = mockDb.current!;
  const realGet = db.axiosImpl.get;
  db.axiosImpl.get = async (url: string) => {
    if (isDownloadOf(uid, url)) throw new Error("timeout");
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

  it("a device with a fast clock still gets an edit made after its own undo", async () => {
    const id = await friendsPhone.add(ME, "Taxi");
    await pollFor(POLL_MS, phone, friendsPhone);
    await withDeviceClock(120 * MINUTE, async () => {
      await phone.remove(ME, id);
      expect(phone.shows("Taxi")).toBe(false);
      await phone.undoRemove(ME, id);
    });
    jest.advanceTimersByTime(10 * MINUTE);
    await friendsPhone.edit(ME, id, "Shared taxi").send();
    await withDeviceClock(120 * MINUTE, () => phone.poll());
    expect(phone.shows("Shared taxi")).toBe(true);
  });

  it("undoing a delete shows an edit made elsewhere in the meantime", async () => {
    const id = await friendsPhone.add(ME, "Taxi");
    await pollFor(POLL_MS, phone, friendsPhone);
    await friendsPhone.edit(ME, id, "Shared taxi").send();
    jest.advanceTimersByTime(1_000);
    await phone.remove(ME, id);
    jest.advanceTimersByTime(1_000);
    await phone.undoRemove(ME, id);
    await pollFor(POLL_MS, phone);
    expect(phone.shows("Shared taxi")).toBe(true);
  });

  it("every sent change gets the database's time at once, whatever the device's clock says", async () => {
    const id = await friendsPhone.add(ME, "Taxi");
    await pollFor(POLL_MS, phone);
    const storedTime = (expenseId: string) =>
      mockDb.current!.root.trips[TRIP][ME].expenses[expenseId].serverTimestamp;
    const writes: [string, () => Promise<unknown>][] = [
      [id, () => phone.edit(ME, id, "Taxi to the airport").send()],
      [id, () => phone.remove(ME, id)],
      [id, () => phone.undoRemove(ME, id)],
      ["-offline", () => phone.sendQueue([phone.addOffline("-offline", "Snack")])],
    ];
    for (const [expenseId, write] of writes) {
      jest.advanceTimersByTime(MINUTE);
      const sentAt = Date.now();
      await withDeviceClock(120 * MINUTE, write);
      expect(storedTime(expenseId)).toBe(sentAt);
      expect(phone.serverTimestampOf(expenseId)).toBe(sentAt);
    }
  });

  it("the database's time for a sent edit is not given to a newer edit", async () => {
    const id = await phone.add(ME, "Taxi");
    await pollFor(POLL_MS, phone);
    const first = phone.edit(ME, id, "Taxi to the airport");
    jest.advanceTimersByTime(1_000);
    phone.edit(ME, id, "Shared taxi");
    await first.send();
    expect(phone.serverTimestampOf(id)).toBeUndefined();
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

  it("an unchanged ledger downloads no Expense again", async () => {
    expect(await phone.http.getAllExpenses(TRIP, ME)).toEqual([]);
    await friendsPhone.add(FRIEND, "Dinner");
    jest.advanceTimersByTime(POLL_MS);
    expect(await phone.http.getAllExpenses(TRIP, ME)).toHaveLength(1);
    expect(await phone.http.getAllExpenses(TRIP, ME)).toEqual([]);
  });

  it("an Expense that arrives while the full ledger loads is not lost", async () => {
    await phone.start({
      // After the full download, before it replaces the list.
      updateUser: async () => {
        await friendsPhone.add(FRIEND, "Dinner");
        await pollFor(POLL_MS, phone);
      },
    });
    await phone.http.touchAllTravelers(TRIP, true);
    await pollFor(POLL_MS, phone);
    expect(phone.shows("Dinner")).toBe(true);
  });

  it("a full sync that fails half way does not hide new Expenses", async () => {
    await friendsPhone.add(FRIEND, "Breakfast");
    jest.advanceTimersByTime(MINUTE);
    await friendsPhone.add(FRIEND, "Lunch");
    const failed = phone.start({
      getTravellers: async () => {
        throw new Error("timeout");
      },
    });
    await expect(failed).rejects.toThrow("timeout");
    await pollFor(POLL_MS, phone);
    expect([phone.shows("Breakfast"), phone.shows("Lunch")]).toEqual([true, true]);
  });

  it("a fast clock elsewhere does not hide an Expense written during a download", async () => {
    mockDb.current!.root.trips[TRIP][FRIEND].expenses["-fast"] = {
      ...expense(FRIEND, "Fast clock"),
      serverTimestamp: Date.now() + 60 * MINUTE,
    };
    await friendsPhone.http.touchAllTravelers(TRIP, true);
    duringNextDownloadOf(FRIEND, () => friendsPhone.add(FRIEND, "Dinner"));
    await pollFor(2 * POLL_MS, phone);
    expect(phone.shows("Dinner")).toBe(true);
  });

  it("Expenses without serverTimestamp still arrive, and so do the ones after them", async () => {
    const legacy = (description: string) => ({
      ...expense(FRIEND, description),
      editedTimestamp: String(Date.now()),
    });
    const ledgers = mockDb.current!.root.trips[TRIP];
    ledgers[FRIEND].expenses = { "-old": legacy("Old") };
    await phone.start();
    expect(phone.shows("Old")).toBe(true);
    await friendsPhone.add(FRIEND, "Dinner");
    await pollFor(POLL_MS, phone);
    expect(phone.shows("Dinner")).toBe(true);
    // Edited by an app version from before serverTimestamp.
    jest.advanceTimersByTime(MINUTE);
    ledgers[FRIEND].expenses["-old"] = legacy("Old, edited");
    await phone.start();
    expect([phone.shows("Old, edited"), phone.shows("Dinner")]).toEqual([true, true]);
  });

  it("without the index in the rules, new Expenses still arrive, and the log says why", async () => {
    mockDb.current!.rules.hasIndex = false;
    const calls = mockDb.current!.meter.byKind["trips/$trip/$uid/expenses"];
    const fullBefore = calls.calls;
    await friendsPhone.add(FRIEND, "Dinner");
    await pollFor(POLL_MS, phone);
    expect(phone.shows("Dinner")).toBe(true);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("[SYNC-INDEX-MISSING]")
    );
    // One full download per Traveller, not one per poll.
    await pollFor(MINUTE, phone);
    expect(calls.calls).toBe(fullBefore + 2);
  });

  it("another failed request is not mistaken for a missing index", async () => {
    await friendsPhone.add(FRIEND, "Dinner");
    failDownloadsOf(FRIEND);
    await pollFor(POLL_MS, phone);
    expect(console.error).not.toHaveBeenCalledWith(
      expect.stringContaining("[SYNC-INDEX-MISSING]")
    );
  });

  it("a change nobody announced arrives within a few minutes", async () => {
    // An app version without touchedAt, whose flag the phone already cleared.
    await friendsPhone.http.storeExpenseWithId(
      TRIP, FRIEND, newId(), expense(FRIEND, "Old app")
    );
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

/** What an app version from before #405 does: it only knows the trip node. */
function oldApp(uid: string) {
  const ledger = () => mockDb.current!.root.trips[TRIP][uid].expenses;
  return {
    ledger,
    put(id: string, description: string) {
      ledger()[id] = {
        ...JSON.parse(JSON.stringify(expense(uid, description))),
        editedTimestamp: String(Date.now()),
        serverTimestamp: Date.now(),
      };
    },
    remove(id: string) {
      Object.assign(ledger()[id], {
        isDeleted: true,
        serverTimestamp: Date.now(),
      });
    },
  };
}

describe("Expenses in the Trip and in their own node", () => {
  let phone: Device, friendsPhone: Device;
  const me = oldApp(ME);
  const ownNode = (uid: string) =>
    mockDb.current!.root.expenses?.[TRIP]?.[uid] ?? {};

  beforeEach(async () => {
    jest.useFakeTimers({ now: new Date("2026-12-31T04:00:00Z") });
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    mockDb.current = createFakeRtdb({
      trips: { [TRIP]: makeTrip({ uids: [ME, FRIEND], expensesPerUid: 3 }) },
    });
    [phone, friendsPhone] = [startDevice(), startDevice()];
    await phone.start();
    await friendsPhone.start();
    await pollFor(POLL_MS, phone, friendsPhone);
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it("every change is written to both places, with the same database time", async () => {
    const id = await phone.add(ME, "Taxi");
    const writes: [string, () => Promise<unknown>][] = [
      ["add", async () => undefined],
      ["edit", () => phone.edit(ME, id, "Taxi to the airport").send()],
      ["delete", () => phone.remove(ME, id)],
      ["undo", () => phone.undoRemove(ME, id)],
    ];
    for (const [change, write] of writes) {
      jest.advanceTimersByTime(MINUTE);
      await write();
      expect([change, ownNode(ME)[id]]).toEqual([change, me.ledger()[id]]);
    }
    expect(me.ledger()[id]).toMatchObject({
      description: "Taxi to the airport",
      isDeleted: false,
    });
  });

  it("changes made offline reach both places when the queue is sent", async () => {
    const id = await phone.add(ME, "Taxi");
    const edited = { ...expense(ME, "Shared taxi"), editedTimestamp: Date.now() };
    const steps = [
      [phone.addOffline("-offline", "Snack")],
      [{ type: "update", id, data: edited }],
      [{ type: "delete", id }],
      [{ type: "restore", id }],
    ];
    for (const items of steps) {
      jest.advanceTimersByTime(MINUTE);
      await phone.sendQueue(items);
      const changed = items[0].id;
      expect(ownNode(ME)[changed]).toEqual(me.ledger()[changed]);
      expect(ownNode(ME)[changed].serverTimestamp).toBe(Date.now());
    }
    expect(ownNode(ME)[id]).toMatchObject({
      description: "Shared taxi",
      isDeleted: false,
    });
  });

  it("an Expense from an old app version arrives, and so do its edit and delete", async () => {
    const seesOnEveryWay = async (description: string) => {
      await friendsPhone.http.touchAllTravelers(TRIP, true);
      await pollFor(POLL_MS, friendsPhone);
      const afterPoll = friendsPhone.shows(description);
      const restarted = startDevice();
      await restarted.start();
      return [afterPoll, restarted.shows(description)];
    };
    me.put("-old", "Bus");
    expect(await seesOnEveryWay("Bus")).toEqual([true, true]);

    const id = await phone.add(ME, "Taxi");
    jest.advanceTimersByTime(MINUTE);
    me.put(id, "Taxi, edited");
    expect(await seesOnEveryWay("Taxi, edited")).toEqual([true, true]);
    expect(friendsPhone.shows("Taxi")).toBe(false);

    jest.advanceTimersByTime(MINUTE);
    me.remove(id);
    expect(await seesOnEveryWay("Taxi, edited")).toEqual([false, false]);
  });

  it("an Expense in both places is listed once, and a deleted one stays deleted", async () => {
    await phone.add(ME, "Taxi");
    await phone.remove(ME, await phone.add(ME, "Mistake"));
    const all = await friendsPhone.http.getAllExpenses(TRIP, ME, false);
    const ids = all.map((e: ExpenseData) => e.id);
    expect(ids).toHaveLength(new Set(ids).size);
    // 3 seeded Expenses per Traveller, and the two added here
    expect(ids).toHaveLength(8);
    await friendsPhone.start();
    expect(friendsPhone.shows("Taxi")).toBe(true);
    expect(friendsPhone.shows("Mistake")).toBe(false);
  });

  it("an Expense found only in its own node is shown", async () => {
    mockDb.current!.root.expenses = {
      [TRIP]: {
        [ME]: { "-new": { ...expense(ME, "Newer app"), serverTimestamp: Date.now() } },
      },
    };
    await friendsPhone.http.touchAllTravelers(TRIP, true);
    await pollFor(POLL_MS, friendsPhone);
    expect(friendsPhone.shows("Newer app")).toBe(true);
    await friendsPhone.start();
    expect(friendsPhone.shows("Newer app")).toBe(true);
  });

  it("undoing the delete of an Expense missing in the Trip brings all of it back", async () => {
    const id = await phone.add(ME, "Taxi");
    // Erased by an app version from before soft deletes.
    delete me.ledger()[id];
    await pollFor(POLL_MS, phone);
    await phone.remove(ME, id);
    jest.advanceTimersByTime(MINUTE);
    await phone.undoRemove(ME, id);
    const all = await friendsPhone.http.getAllExpenses(TRIP, ME, false);
    expect(all.find((e: ExpenseData) => e.id === id)).toMatchObject({
      description: "Taxi",
      amount: 1,
      isDeleted: false,
    });
  });

  it("deleting an Expense that is not copied yet leaves no fragment of it", async () => {
    const id = "-old";
    me.put(id, "Bus");
    await phone.http.touchAllTravelers(TRIP, true);
    await pollFor(POLL_MS, phone, friendsPhone);
    expect(friendsPhone.shows("Bus")).toBe(true);
    await phone.remove(ME, id);
    expect(me.ledger()[id].isDeleted).toBe(true);
    expect(phone.serverTimestampOf(id)).toBe(Date.now());
    expect(ownNode(ME)[id]).toBeUndefined();
    await pollFor(POLL_MS, friendsPhone);
    expect(friendsPhone.shows("Bus")).toBe(false);
  });

  it("before the rules are deployed everything works in the Trip alone", async () => {
    mockDb.current!.rules.hasExpensesNode = false;
    const id = await phone.add(ME, "Taxi");
    await pollFor(POLL_MS, phone, friendsPhone);
    expect(friendsPhone.shows("Taxi")).toBe(true);

    jest.advanceTimersByTime(MINUTE);
    await phone.edit(ME, id, "Shared taxi").send();
    expect(phone.serverTimestampOf(id)).toBe(Date.now());
    await friendsPhone.start();
    expect(friendsPhone.shows("Shared taxi")).toBe(true);

    await phone.remove(ME, id);
    await pollFor(POLL_MS, friendsPhone);
    expect(friendsPhone.shows("Shared taxi")).toBe(false);
    expect(mockDb.current!.root.expenses).toBeUndefined();
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("[EXPENSES-NODE-REFUSED]")
    );
  });

  it("once the Trip refuses Expenses, every change is saved in their own node", async () => {
    const id = await phone.add(ME, "Taxi");
    await pollFor(POLL_MS, phone, friendsPhone);
    const inTrip = JSON.stringify(me.ledger());
    mockDb.current!.rules.tripTakesExpenses = false;

    await phone.add(ME, "Snack");
    await phone.sendQueue([phone.addOffline("-offline", "Coffee")]);
    await phone.edit(ME, id, "Shared taxi").send();
    expect(phone.serverTimestampOf("-offline")).toBe(Date.now());
    expect(phone.serverTimestampOf(id)).toBe(Date.now());
    await pollFor(POLL_MS, friendsPhone);
    for (const description of ["Snack", "Coffee", "Shared taxi"]) {
      expect([description, friendsPhone.shows(description)]).toEqual([description, true]);
    }
    expect(friendsPhone.shows("Taxi")).toBe(false);

    jest.advanceTimersByTime(MINUTE);
    await phone.remove(ME, id);
    await pollFor(POLL_MS, friendsPhone);
    expect(friendsPhone.shows("Shared taxi")).toBe(false);

    jest.advanceTimersByTime(MINUTE);
    await phone.undoRemove(ME, id);
    // As after the old copies are removed, on a device that loads everything.
    expect(JSON.stringify(me.ledger())).toBe(inTrip);
    delete mockDb.current!.root.trips[TRIP][ME];
    await friendsPhone.start();
    expect(friendsPhone.shows("Shared taxi")).toBe(true);
    expect(friendsPhone.shows("Snack")).toBe(true);
  });

  it.each([
    ["the Trip", `/${FRIEND}/expenses`],
    ["their own node", `/expenses/${TRIP}/${FRIEND}`],
  ])("Expenses that could not be loaded from %s are caught up", async (_place, path) => {
    await friendsPhone.add(FRIEND, "Dinner");
    const db = mockDb.current!;
    const realGet = db.axiosImpl.get;
    db.axiosImpl.get = async (url: string) => {
      if (url.includes(path)) throw new Error("timeout");
      return realGet(url);
    };
    await expect(phone.start()).rejects.toThrow("timeout");
    await pollFor(POLL_MS, phone);
    db.axiosImpl.get = realGet;
    await pollFor(MINUTE, phone);
    expect(phone.shows("Dinner")).toBe(true);
  });
});
