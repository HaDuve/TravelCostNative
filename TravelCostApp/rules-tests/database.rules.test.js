/**
 * Emulator tests for database.rules.json (Realtime Database).
 *
 * Run with `pnpm test:rules` from TravelCostApp/. The script starts the
 * Realtime Database emulator through `firebase emulators:exec`, so Java must
 * be installed locally.
 *
 * Access is scoped by trip membership (`trips/<tripId>/members/<uid>`):
 * - Trip members read and write the whole trip (metadata, categories,
 *   Travellers, Expenses, push tokens).
 * - A signed-in non-member can read only the trip name, and can add only
 *   themselves to `members` (joining by invite link).
 * - Expenses are also stored at `expenses/<tripId>/<uid>/<expenseId>` (#405),
 *   with the same access as inside the trip.
 * - Users read and write their own node; other users see only `userName`.
 * - Split history lives at `splitHistory/<tripId>/<entryId>`: trip members
 *   read it and may only append (create-only, author = caller, valid shape).
 *   It is deleted only in the same write as its trip.
 * - `server/<config>` leaves are readable when signed in; `server/feedback`
 *   is create-only.
 * - Anonymous access is denied everywhere.
 */
const fs = require("fs");
const path = require("path");
const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");

const PROJECT_ID = "travelcostnative";
const RULES_PATH = path.join(__dirname, "..", "database.rules.json");

const [EMULATOR_HOST, EMULATOR_PORT] = (
  process.env.FIREBASE_DATABASE_EMULATOR_HOST || "127.0.0.1:9000"
).split(":");

const TRIP_ID = "trip-1";
const OTHER_TRIP_ID = "trip-2";
const MEMBER_UID = "user-a";
const CO_MEMBER_UID = "user-b";
const OUTSIDER_UID = "user-c";

function historyEntry(id, byUid, overrides = {}) {
  return {
    id,
    kind: "added",
    description: "Dinner",
    byUid,
    byName: "Alex",
    timestamp: 1700000000000,
    tripCurrency: "EUR",
    balanceChanges: [
      { userName: "Alex", amount: 12.4 },
      { userName: "Bea", amount: -12.4 },
    ],
    ...overrides,
  };
}

function expense(overrides = {}) {
  return {
    uid: CO_MEMBER_UID,
    description: "Dinner",
    amount: 7,
    date: "2026-01-01T00:00:00.000Z",
    serverTimestamp: 1700000000001,
    ...overrides,
  };
}

const SEED = {
  server: {
    VEXO: "vexo-key",
    REVCAT_A: "revcat-key",
    feedback: {
      "fb-1": { uid: CO_MEMBER_UID, feedbackString: "Great app", timestamp: 1 },
    },
  },
  trips: {
    [TRIP_ID]: {
      tripName: "Lisbon",
      tripCurrency: "EUR",
      members: { [MEMBER_UID]: true, [CO_MEMBER_UID]: true },
      categories: { food: { name: "Food", icon: "fast-food" } },
      travellers: {
        [MEMBER_UID]: { uid: MEMBER_UID, userName: "Alex" },
        [CO_MEMBER_UID]: { uid: CO_MEMBER_UID, userName: "Bea" },
      },
      tokens: {
        "token-1": { token: { data: "ExponentPushToken[abc]" } },
      },
      [MEMBER_UID]: {
        expenses: {
          "exp-1": {
            id: "exp-1",
            description: "Dinner",
            amount: 42,
            serverTimestamp: 1700000000000,
          },
        },
      },
      [CO_MEMBER_UID]: {
        expenses: {
          "exp-2": { id: "exp-2", amount: 7, serverTimestamp: 1700000000001 },
        },
      },
    },
    [OTHER_TRIP_ID]: {
      tripName: "Porto",
      members: { [OUTSIDER_UID]: true },
      travellers: { [OUTSIDER_UID]: { uid: OUTSIDER_UID, userName: "Cem" } },
    },
  },
  expenses: {
    [TRIP_ID]: {
      [MEMBER_UID]: {
        "exp-1": expense({
          uid: MEMBER_UID,
          amount: 42,
          serverTimestamp: 1700000000000,
        }),
      },
      [CO_MEMBER_UID]: { "exp-2": expense() },
    },
  },
  splitHistory: {
    [TRIP_ID]: {
      "0000000001000-aaaaaa": historyEntry("0000000001000-aaaaaa", MEMBER_UID),
    },
    [OTHER_TRIP_ID]: {
      "0000000002000-bbbbbb": historyEntry("0000000002000-bbbbbb", OUTSIDER_UID),
    },
  },
  users: {
    [MEMBER_UID]: {
      userName: "Alex",
      currentTrip: TRIP_ID,
      tripHistory: [TRIP_ID],
    },
    [CO_MEMBER_UID]: {
      userName: "Bea",
      currentTrip: TRIP_ID,
      tripHistory: [TRIP_ID],
    },
  },
};

/** Trip paths the app reads and writes through util/http.tsx. */
const TRIP_PATHS = [
  { name: "trip metadata field", path: `/trips/${TRIP_ID}/tripCurrency`, value: "USD" },
  { name: "trip categories", path: `/trips/${TRIP_ID}/categories`, value: { food: { name: "Food" } } },
  {
    name: "trip travellers",
    path: `/trips/${TRIP_ID}/travellers`,
    value: { [MEMBER_UID]: { uid: MEMBER_UID, userName: "Alex" } },
  },
  {
    name: "single traveller",
    path: `/trips/${TRIP_ID}/travellers/${MEMBER_UID}`,
    value: { uid: MEMBER_UID, userName: "Alex" },
  },
  {
    name: "own expenses",
    path: `/trips/${TRIP_ID}/${MEMBER_UID}/expenses`,
    value: { "exp-3": { id: "exp-3", amount: 10, serverTimestamp: 1 } },
  },
  {
    name: "single expense",
    path: `/trips/${TRIP_ID}/${MEMBER_UID}/expenses/exp-1`,
    value: { id: "exp-1", amount: 43, serverTimestamp: 1700000000002 },
  },
  {
    name: "co-member expenses",
    path: `/trips/${TRIP_ID}/${CO_MEMBER_UID}/expenses`,
    value: { "exp-4": { id: "exp-4", amount: 1, serverTimestamp: 2 } },
  },
  {
    name: "trip tokens",
    path: `/trips/${TRIP_ID}/tokens`,
    value: { "token-2": { token: { data: "ExponentPushToken[xyz]" } } },
  },
  {
    name: "the trip's Expenses in their own node",
    path: `/expenses/${TRIP_ID}`,
    value: { [MEMBER_UID]: { "exp-3": expense() } },
  },
  {
    name: "own Expenses in their own node",
    path: `/expenses/${TRIP_ID}/${MEMBER_UID}`,
    value: { "exp-3": expense() },
  },
  {
    name: "a co-member's Expense in its own node",
    path: `/expenses/${TRIP_ID}/${CO_MEMBER_UID}/exp-2`,
    value: expense({ amount: 8 }),
  },
];

let testEnv;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    database: {
      host: EMULATOR_HOST,
      port: Number(EMULATOR_PORT),
      rules: fs.readFileSync(RULES_PATH, "utf8"),
    },
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearDatabase();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await ctx.database().ref("/").set(SEED);
  });
});

const anonymousDb = () => testEnv.unauthenticatedContext().database();
const dbAs = (uid) => testEnv.authenticatedContext(uid).database();
const memberDb = () => dbAs(MEMBER_UID);
const outsiderDb = () => dbAs(OUTSIDER_UID);

async function readAdmin(p) {
  let value;
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    value = (await ctx.database().ref(p).once("value")).val();
  });
  return value;
}

describe("anonymous access is denied", () => {
  const anonymousPaths = [
    "/",
    "/server",
    "/server/VEXO",
    "/server/feedback",
    "/trips",
    "/expenses",
    "/splitHistory",
    `/splitHistory/${TRIP_ID}`,
    `/splitHistory/${TRIP_ID}/0000000001000-aaaaaa`,
    `/trips/${TRIP_ID}`,
    `/trips/${TRIP_ID}/tripName`,
    `/users/${MEMBER_UID}`,
    `/users/${MEMBER_UID}/userName`,
    ...TRIP_PATHS.map((p) => p.path),
  ];

  test.each(anonymousPaths)("denies anonymous read of %s", async (p) => {
    await assertFails(anonymousDb().ref(p).once("value"));
  });

  test.each(anonymousPaths)("denies anonymous write of %s", async (p) => {
    await assertFails(anonymousDb().ref(p).set({ x: 1 }));
  });

  test("denies anonymous trip creation, join and feedback", async () => {
    await assertFails(
      anonymousDb().ref("/trips").push({ tripName: "X", members: { anon: true } })
    );
    await assertFails(anonymousDb().ref(`/trips/${TRIP_ID}/members/anon`).set(true));
    await assertFails(
      anonymousDb().ref("/server/feedback").push({ uid: "anon", feedbackString: "x" })
    );
  });
});

describe("trip members", () => {
  test.each(TRIP_PATHS)("member reads $name", async ({ path: p }) => {
    await assertSucceeds(memberDb().ref(p).once("value"));
  });

  test.each(TRIP_PATHS)("member writes $name", async ({ path: p, value }) => {
    await assertSucceeds(memberDb().ref(p).set(value));
  });

  test("member reads the trip shallowly and in full", async () => {
    await assertSucceeds(memberDb().ref(`/trips/${TRIP_ID}`).once("value"));
  });

  test("member patches trip metadata and removes a Traveller", async () => {
    await assertSucceeds(
      memberDb().ref(`/trips/${TRIP_ID}`).update({ tripName: "Lisboa", totalBudget: "500" })
    );
    await assertSucceeds(
      memberDb().ref(`/trips/${TRIP_ID}/travellers/${CO_MEMBER_UID}`).remove()
    );
  });

  test("member runs the ordered Expenses query (serverTimestamp)", async () => {
    const snap = await assertSucceeds(
      memberDb()
        .ref(`/trips/${TRIP_ID}/${CO_MEMBER_UID}/expenses`)
        .orderByChild("serverTimestamp")
        .startAt(1700000000001)
        .once("value")
    );
    expect(Object.keys(snap.val())).toEqual(["exp-2"]);
  });

  test("member deletes the trip", async () => {
    await assertSucceeds(memberDb().ref(`/trips/${TRIP_ID}`).remove());
  });

  test("member cannot list all trips", async () => {
    await assertFails(memberDb().ref("/trips").once("value"));
    await assertFails(memberDb().ref("/expenses").once("value"));
    await assertFails(memberDb().ref("/").once("value"));
  });
});

describe("signed-in non-members", () => {
  test.each(TRIP_PATHS)("non-member cannot read $name", async ({ path: p }) => {
    await assertFails(outsiderDb().ref(p).once("value"));
  });

  test.each(TRIP_PATHS)("non-member cannot write $name", async ({ path: p, value }) => {
    await assertFails(outsiderDb().ref(p).set(value));
  });

  test("non-member cannot read the trip node or its members", async () => {
    await assertFails(outsiderDb().ref(`/trips/${TRIP_ID}`).once("value"));
    await assertFails(outsiderDb().ref(`/trips/${TRIP_ID}/members`).once("value"));
  });

  test("non-member cannot overwrite or delete the trip", async () => {
    await assertFails(
      outsiderDb().ref(`/trips/${TRIP_ID}`).set({ members: { [OUTSIDER_UID]: true } })
    );
    await assertFails(outsiderDb().ref(`/trips/${TRIP_ID}`).remove());
  });

  test("non-member reads only the trip name (join preview)", async () => {
    const snap = await assertSucceeds(
      outsiderDb().ref(`/trips/${TRIP_ID}/tripName`).once("value")
    );
    expect(snap.val()).toBe("Lisbon");
  });

  test("non-member cannot add or remove someone else's membership", async () => {
    await assertFails(
      outsiderDb().ref(`/trips/${TRIP_ID}/members/someone-else`).set(true)
    );
    await assertFails(
      outsiderDb().ref(`/trips/${TRIP_ID}/members/${MEMBER_UID}`).remove()
    );
  });

  test("membership value must be true", async () => {
    await assertFails(
      outsiderDb().ref(`/trips/${TRIP_ID}/members/${OUTSIDER_UID}`).set("yes")
    );
  });

  test("a membership write for a missing trip only creates the caller's own empty trip", async () => {
    // Allowed by the create rule (the new trip lists the caller as a member);
    // it gives no access to anyone else's data.
    await assertSucceeds(
      outsiderDb().ref(`/trips/no-such-trip/members/${OUTSIDER_UID}`).set(true)
    );
    expect(await readAdmin("/trips/no-such-trip")).toEqual({
      members: { [OUTSIDER_UID]: true },
    });
  });
});

describe("joining by invite", () => {
  test("a Traveller joins, adds themselves to the roster and sees the shared ledger", async () => {
    const db = outsiderDb();
    await assertSucceeds(db.ref(`/trips/${TRIP_ID}/tripName`).once("value"));
    await assertSucceeds(db.ref(`/trips/${TRIP_ID}/members/${OUTSIDER_UID}`).set(true));
    await assertSucceeds(
      db
        .ref(`/trips/${TRIP_ID}/travellers/${OUTSIDER_UID}`)
        .set({ uid: OUTSIDER_UID, userName: "Cem" })
    );

    const roster = await assertSucceeds(db.ref(`/trips/${TRIP_ID}/travellers`).once("value"));
    expect(Object.keys(roster.val()).sort()).toEqual([MEMBER_UID, CO_MEMBER_UID, OUTSIDER_UID].sort());

    const ledger = await assertSucceeds(
      db.ref(`/trips/${TRIP_ID}/${MEMBER_UID}/expenses`).once("value")
    );
    expect(ledger.val()).toHaveProperty("exp-1");

    await assertSucceeds(
      db
        .ref(`/trips/${TRIP_ID}/${OUTSIDER_UID}/expenses`)
        .push({ amount: 5, serverTimestamp: 3 })
    );
  });

  test("a full Trip: someone reads the roster, does not join, and takes the membership back", async () => {
    const db = outsiderDb();
    const membership = db.ref(`/trips/${TRIP_ID}/members/${OUTSIDER_UID}`);
    await assertSucceeds(membership.set(true));
    await assertSucceeds(db.ref(`/trips/${TRIP_ID}/premiumTravellers`).once("value"));
    await assertSucceeds(membership.remove());
    await assertFails(db.ref(`/trips/${TRIP_ID}/travellers`).once("value"));
  });

  test("only Travellers say that they have Premium, and never on a missing trip", async () => {
    const mark = `premiumTravellers/${MEMBER_UID}`;
    await assertSucceeds(memberDb().ref(`/trips/${TRIP_ID}/${mark}`).set(true));
    await assertFails(outsiderDb().ref(`/trips/${TRIP_ID}/${mark}`).set(true));
    await assertFails(memberDb().ref(`/trips/no-such-trip/${mark}`).set(true));
  });

  test("re-writing an existing membership succeeds (self-heal on trip load)", async () => {
    await assertSucceeds(memberDb().ref(`/trips/${TRIP_ID}/members/${MEMBER_UID}`).set(true));
  });
});

describe("trip creation", () => {
  test("creating a trip that lists the creator as a member succeeds", async () => {
    const ref = await assertSucceeds(
      memberDb().ref("/trips").push({ tripName: "New", members: { [MEMBER_UID]: true } })
    );
    await assertSucceeds(
      memberDb()
        .ref(`/trips/${ref.key}/travellers/${MEMBER_UID}`)
        .set({ uid: MEMBER_UID, userName: "Alex" })
    );
    await assertSucceeds(memberDb().ref(`/trips/${ref.key}`).once("value"));
  });

  test("creating a trip without the creator as a member is denied", async () => {
    await assertFails(memberDb().ref("/trips").push({ tripName: "New" }));
    await assertFails(
      memberDb().ref("/trips").push({ tripName: "New", members: { [CO_MEMBER_UID]: true } })
    );
  });
});

describe("users", () => {
  test("user reads and writes their own node", async () => {
    await assertSucceeds(memberDb().ref(`/users/${MEMBER_UID}`).once("value"));
    await assertSucceeds(
      memberDb().ref(`/users/${MEMBER_UID}`).update({ currentTrip: TRIP_ID })
    );
    await assertSucceeds(
      memberDb().ref(`/users/${MEMBER_UID}/tripHistory`).set([TRIP_ID])
    );
  });

  test("a new user creates their own node", async () => {
    await assertSucceeds(
      dbAs("user-new").ref("/users/user-new").set({ userName: "New" })
    );
  });

  test("user reads only userName of another user", async () => {
    const snap = await assertSucceeds(
      memberDb().ref(`/users/${CO_MEMBER_UID}/userName`).once("value")
    );
    expect(snap.val()).toBe("Bea");
    await assertFails(memberDb().ref(`/users/${CO_MEMBER_UID}`).once("value"));
    await assertFails(
      memberDb().ref(`/users/${CO_MEMBER_UID}/tripHistory`).once("value")
    );
    await assertFails(
      memberDb().ref(`/users/${CO_MEMBER_UID}/currentTrip`).once("value")
    );
  });

  test("user cannot write another user's node", async () => {
    await assertFails(memberDb().ref(`/users/${CO_MEMBER_UID}`).update({ userName: "X" }));
    await assertFails(memberDb().ref(`/users/${CO_MEMBER_UID}/userName`).set("X"));
    await assertFails(memberDb().ref(`/users/${CO_MEMBER_UID}`).remove());
  });

  test("user cannot list all users", async () => {
    await assertFails(memberDb().ref("/users").once("value"));
  });
});

describe("server", () => {
  test("signed-in user reads a config leaf", async () => {
    const snap = await assertSucceeds(memberDb().ref("/server/VEXO").once("value"));
    expect(snap.val()).toBe("vexo-key");
  });

  test("the whole server node and feedback are not readable", async () => {
    await assertFails(memberDb().ref("/server").once("value"));
    await assertFails(memberDb().ref("/server/feedback").once("value"));
    await assertFails(memberDb().ref("/server/feedback/fb-1").once("value"));
  });

  test("config is not writable", async () => {
    await assertFails(memberDb().ref("/server/VEXO").set("evil"));
    await assertFails(memberDb().ref("/server").set({}));
  });

  test("feedback is create-only, under the sender's own uid", async () => {
    await assertSucceeds(
      memberDb()
        .ref("/server/feedback")
        .push({ uid: MEMBER_UID, feedbackString: "Works", timestamp: 2 })
    );
    await assertFails(
      memberDb()
        .ref("/server/feedback")
        .push({ uid: CO_MEMBER_UID, feedbackString: "Spoof", timestamp: 2 })
    );
    await assertFails(
      memberDb().ref("/server/feedback/fb-1").set({ uid: MEMBER_UID, feedbackString: "x" })
    );
    await assertFails(memberDb().ref("/server/feedback/fb-1").remove());
    expect(await readAdmin("/server/feedback/fb-1/feedbackString")).toBe("Great app");
  });
});

describe("legacy trips after the membership backfill", () => {
  const { buildTripMembersUpdate } = require("../scripts/backfill-trip-members");

  const LEGACY = {
    trips: {
      legacy: {
        tripName: "Old trip",
        travellers: { "-Npushkey": { uid: "old-alice", userName: "Alice" } },
        "old-bob": { expenses: { e1: { amount: 3, serverTimestamp: 1 } } },
      },
    },
    users: {
      "old-carol": { userName: "Carol", tripHistory: ["legacy"] },
    },
  };

  beforeEach(async () => {
    await testEnv.clearDatabase();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx.database().ref("/").set(LEGACY);
    });
  });

  test("before the backfill, legacy Travellers are locked out", async () => {
    await assertFails(dbAs("old-alice").ref("/trips/legacy/travellers").once("value"));
  });

  test("after the backfill, every legacy Traveller reads the ledger and others do not", async () => {
    const { update } = buildTripMembersUpdate(LEGACY.users, LEGACY.trips);
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx.database().ref("/").update(update);
    });

    for (const uid of ["old-alice", "old-bob", "old-carol"]) {
      await assertSucceeds(
        dbAs(uid).ref("/trips/legacy/old-bob/expenses").once("value")
      );
    }
    await assertFails(dbAs(OUTSIDER_UID).ref("/trips/legacy/travellers").once("value"));
    expect(await readAdmin("/trips/legacy/tripName")).toBe("Old trip");
  });
});

describe("split history", () => {
  const NEW_ID = "0000000003000-cccccc";
  const historyRef = (db, tripId = TRIP_ID, id = NEW_ID) =>
    db.ref(`/splitHistory/${tripId}/${id}`);

  test("a member reads the history of their trip, including the paged key query", async () => {
    await assertSucceeds(memberDb().ref(`/splitHistory/${TRIP_ID}`).once("value"));
    const snap = await assertSucceeds(
      memberDb()
        .ref(`/splitHistory/${TRIP_ID}`)
        .orderByKey()
        .limitToLast(21)
        .once("value")
    );
    expect(Object.keys(snap.val())).toEqual(["0000000001000-aaaaaa"]);
  });

  test("a co-member reads the same history", async () => {
    await assertSucceeds(dbAs(CO_MEMBER_UID).ref(`/splitHistory/${TRIP_ID}`).once("value"));
  });

  test("a non-member cannot read the history, the list of trips' histories or one entry", async () => {
    await assertFails(outsiderDb().ref(`/splitHistory/${TRIP_ID}`).once("value"));
    await assertFails(
      outsiderDb().ref(`/splitHistory/${TRIP_ID}/0000000001000-aaaaaa`).once("value")
    );
    await assertFails(outsiderDb().ref("/splitHistory").once("value"));
    await assertFails(memberDb().ref("/splitHistory").once("value"));
    await assertFails(memberDb().ref(`/splitHistory/${OTHER_TRIP_ID}`).once("value"));
  });

  test("a member appends an entry authored by themselves", async () => {
    await assertSucceeds(historyRef(memberDb()).set(historyEntry(NEW_ID, MEMBER_UID)));
    expect((await readAdmin(`/splitHistory/${TRIP_ID}/${NEW_ID}`)).byUid).toBe(MEMBER_UID);
  });

  test("a settlement entry without a description is accepted", async () => {
    const { description, ...rest } = historyEntry(NEW_ID, MEMBER_UID, { kind: "settlement" });
    await assertSucceeds(historyRef(memberDb()).set(rest));
  });

  const groupedRange = () => ({
    range: { rangeId: "r1", startDate: "2026-01-01", endDate: "2026-01-02" },
    days: [
      { date: "2026-01-01", balanceChanges: [{ userName: "Alice", amount: 5 }] },
      { date: "2026-01-02", balanceChanges: [{ userName: "Alice", amount: 5 }] },
    ],
  });

  test("a member appends a grouped Ranged expense entry and a single-day entry labelled with its range", async () => {
    await assertSucceeds(
      historyRef(memberDb()).set(historyEntry(NEW_ID, MEMBER_UID, groupedRange()))
    );
    const { days, ...single } = groupedRange();
    const otherId = "0000000004000-dddddd";
    await assertSucceeds(
      historyRef(memberDb(), TRIP_ID, otherId).set(historyEntry(otherId, MEMBER_UID, single))
    );
  });

  test.each([
    ["a range without an end date", { range: { rangeId: "r1", startDate: "2026-01-01" } }],
    ["a non-string range id", { range: { rangeId: 7, startDate: "a", endDate: "b" } }],
    ["a range that is not an object", { range: "2026-01-01" }],
    ["a day without a date", { days: [{ balanceChanges: [{ userName: "A", amount: 1 }] }] }],
    ["a day without balance changes", { days: [{ date: "2026-01-01" }] }],
    ["days that are not a list", { days: "many" }],
    ["a day with a malformed date", { days: [{ date: "tomorrow", balanceChanges: [{ userName: "A", amount: 1 }] }] }],
    ["a day with an empty balance change list", { days: [{ date: "2026-01-01", balanceChanges: [] }] }],
    ["a day whose balance change has no amount", { days: [{ date: "2026-01-01", balanceChanges: [{ userName: "A" }] }] }],
    ["a day whose balance change has a non-numeric amount", { days: [{ date: "2026-01-01", balanceChanges: [{ userName: "A", amount: "5" }] }] }],
    ["a day whose balance change carries extra fields", { days: [{ date: "2026-01-01", balanceChanges: [{ userName: "A", amount: 1, x: 1 }] }] }],
    ["a day with extra fields", { days: [{ date: "2026-01-01", extra: 1, balanceChanges: [{ userName: "A", amount: 1 }] }] }],
  ])("rejects an entry with %s", async (_label, overrides) => {
    const bad = JSON.parse(
      JSON.stringify(historyEntry(NEW_ID, MEMBER_UID, { ...groupedRange(), ...overrides }))
    );
    await assertFails(historyRef(memberDb()).set(bad));
  });

  test("a non-member cannot append to someone else's trip history", async () => {
    await assertFails(historyRef(outsiderDb()).set(historyEntry(NEW_ID, OUTSIDER_UID)));
  });

  test("a member cannot append to another trip's history", async () => {
    await assertFails(
      historyRef(memberDb(), OTHER_TRIP_ID).set(historyEntry(NEW_ID, MEMBER_UID))
    );
  });

  test("a member cannot sign an entry as another Traveller", async () => {
    await assertFails(historyRef(memberDb()).set(historyEntry(NEW_ID, CO_MEMBER_UID)));
  });

  test("history is append-only: no overwrite, edit or delete of an existing entry", async () => {
    const existing = "0000000001000-aaaaaa";
    await assertFails(
      historyRef(memberDb(), TRIP_ID, existing).set(
        historyEntry(existing, MEMBER_UID, { description: "Changed" })
      )
    );
    await assertFails(historyRef(memberDb(), TRIP_ID, existing).remove());
    await assertFails(
      historyRef(memberDb(), TRIP_ID, existing).update({ description: "Changed" })
    );
    await assertFails(memberDb().ref(`/splitHistory/${TRIP_ID}`).remove());
    expect((await readAdmin(`/splitHistory/${TRIP_ID}/${existing}`)).description).toBe("Dinner");
  });

  /** The app's deleteTrip: both nodes removed in one write. */
  const deleteTripWithHistory = (db, tripId = TRIP_ID) =>
    db.ref("/").update({
      [`trips/${tripId}`]: null,
      [`splitHistory/${tripId}`]: null,
    });

  test("a member deletes the trip together with its history", async () => {
    await assertSucceeds(deleteTripWithHistory(memberDb()));
    expect(await readAdmin(`/trips/${TRIP_ID}`)).toBeNull();
    expect(await readAdmin(`/splitHistory/${TRIP_ID}`)).toBeNull();
    expect(await readAdmin(`/splitHistory/${OTHER_TRIP_ID}`)).not.toBeNull();
  });

  test("a trip without history is deleted the same way", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx.database().ref(`/splitHistory/${TRIP_ID}`).remove();
    });
    await assertSucceeds(deleteTripWithHistory(memberDb()));
    expect(await readAdmin(`/trips/${TRIP_ID}`)).toBeNull();
  });

  test("nobody else can delete the trip together with its history", async () => {
    await assertFails(deleteTripWithHistory(outsiderDb()));
    await assertFails(deleteTripWithHistory(anonymousDb()));
    await assertFails(deleteTripWithHistory(memberDb(), OTHER_TRIP_ID));
    expect(await readAdmin(`/splitHistory/${TRIP_ID}`)).not.toBeNull();
    expect(await readAdmin(`/splitHistory/${OTHER_TRIP_ID}`)).not.toBeNull();
  });

  test("the history cannot be wiped while the trip stays", async () => {
    const existing = "0000000001000-aaaaaa";
    const wipes = [
      // The history alone, or next to another change of the trip.
      { [`splitHistory/${TRIP_ID}`]: null },
      { [`splitHistory/${TRIP_ID}`]: null, [`trips/${TRIP_ID}/tripName`]: "Renamed" },
      { [`splitHistory/${TRIP_ID}/${existing}`]: null },
      // The trip replaced instead of deleted.
      {
        [`splitHistory/${TRIP_ID}`]: null,
        [`trips/${TRIP_ID}`]: { tripName: "New", members: { [MEMBER_UID]: true } },
      },
    ];
    for (const wipe of wipes) {
      await assertFails(memberDb().ref("/").update(wipe));
    }
    expect((await readAdmin(`/splitHistory/${TRIP_ID}/${existing}`)).description).toBe("Dinner");
  });

  test("deleting the trip is no way to rewrite its history", async () => {
    await assertFails(
      memberDb().ref("/").update({
        [`trips/${TRIP_ID}`]: null,
        [`splitHistory/${TRIP_ID}`]: {
          "0000000001000-aaaaaa": historyEntry("0000000001000-aaaaaa", MEMBER_UID, {
            description: "Changed",
          }),
        },
      })
    );
  });

  test.each([
    ["an unknown kind", { kind: "hacked" }],
    ["an id that differs from its key", { id: "other" }],
    ["a non-numeric timestamp", { timestamp: "now" }],
    ["a missing currency", { tripCurrency: undefined }],
    ["missing balance changes", { balanceChanges: undefined }],
    ["a non-string description", { description: 5 }],
    ["an over-long description", { description: "x".repeat(501) }],
    ["an over-long author name", { byName: "x".repeat(101) }],
    ["an unknown extra field", { extra: "x" }],
    ["a balance change without amount", { balanceChanges: [{ userName: "Alex" }] }],
    ["a non-numeric balance change amount", { balanceChanges: [{ userName: "Alex", amount: "5" }] }],
    ["a non-string balance change userName", { balanceChanges: [{ userName: 5, amount: 5 }] }],
    ["an over-long balance change userName", { balanceChanges: [{ userName: "x".repeat(101), amount: 5 }] }],
    ["an extra field on a balance change", { balanceChanges: [{ userName: "Alex", amount: 5, x: 1 }] }],
    ["balance changes that are not a collection", { balanceChanges: "none" }],
    [
      "too many balance changes",
      { balanceChanges: Array.from({ length: 101 }, (_, i) => ({ userName: `N${i}`, amount: 1 })) },
    ],
  ])("rejects an entry with %s", async (_label, overrides) => {
    const bad = JSON.parse(
      JSON.stringify(historyEntry(NEW_ID, MEMBER_UID, overrides))
    );
    await assertFails(historyRef(memberDb()).set(bad));
  });

  test("a member still cannot reach history through the trip node", async () => {
    await assertSucceeds(memberDb().ref(`/trips/${TRIP_ID}`).once("value"));
    expect(await readAdmin(`/trips/${TRIP_ID}/splitHistory`)).toBeNull();
  });
});

/**
 * The app's Expense requests, sent over REST as util/http.tsx does: every
 * change goes to the trip node and to the Expenses' own node in one write.
 */
describe("Expenses in both places", () => {
  const IN_TRIP = `trips/${TRIP_ID}/${CO_MEMBER_UID}/expenses`;
  const OWN_NODE = `expenses/${TRIP_ID}/${CO_MEMBER_UID}`;
  const SERVER_NOW = { ".sv": "timestamp" };

  const base64 = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  /** The emulator takes unsigned ID tokens. */
  function tokenOf(uid) {
    const now = Math.floor(Date.now() / 1000);
    const claims = {
      sub: uid,
      user_id: uid,
      iat: now,
      exp: now + 3600,
      aud: PROJECT_ID,
      iss: `https://securetoken.google.com/${PROJECT_ID}`,
      firebase: { sign_in_provider: "custom", identities: {} },
    };
    return `${base64({ alg: "none", typ: "JWT" })}.${base64(claims)}.`;
  }

  async function restAs(uid, method, pathName, { query = "", body } = {}) {
    const response = await fetch(
      `http://${EMULATOR_HOST}:${EMULATOR_PORT}/${pathName}.json?ns=${PROJECT_ID}${query}&auth=${tokenOf(uid)}`,
      { method, body: body && JSON.stringify(body) }
    );
    return { status: response.status, data: await response.json() };
  }

  const addToBoth = (uid, id, fields) =>
    restAs(uid, "PATCH", "", {
      body: {
        [`${IN_TRIP}/${id}`]: { ...fields, serverTimestamp: SERVER_NOW },
        [`${OWN_NODE}/${id}`]: { ...fields, serverTimestamp: SERVER_NOW },
      },
    });
  const deleteInBoth = (uid, id) =>
    restAs(uid, "PATCH", "", {
      body: Object.fromEntries(
        [IN_TRIP, OWN_NODE].flatMap((place) => [
          [`${place}/${id}/isDeleted`, true],
          [`${place}/${id}/serverTimestamp`, SERVER_NOW],
        ])
      ),
    });

  test("one write reaches both places with the same database time, and answers with it", async () => {
    const { serverTimestamp, ...fields } = expense();
    const { status, data } = await addToBoth(MEMBER_UID, "exp-9", fields);
    expect(status).toBe(200);
    const saved = data.trips[TRIP_ID][CO_MEMBER_UID].expenses["exp-9"];
    expect(saved).toEqual({ ...fields, serverTimestamp: expect.any(Number) });
    expect(await readAdmin(`${IN_TRIP}/exp-9`)).toEqual(saved);
    expect(await readAdmin(`${OWN_NODE}/exp-9`)).toEqual(saved);
  });

  test("a soft delete changes both copies and answers with the database's time", async () => {
    const { status, data } = await deleteInBoth(MEMBER_UID, "exp-2");
    expect(status).toBe(200);
    const deleted = data.trips[TRIP_ID][CO_MEMBER_UID].expenses["exp-2"];
    expect(deleted).toEqual({
      isDeleted: true,
      serverTimestamp: expect.any(Number),
    });
    expect(await readAdmin(`${IN_TRIP}/exp-2`)).toMatchObject({ amount: 7, ...deleted });
    expect(await readAdmin(`${OWN_NODE}/exp-2`)).toEqual(expense(deleted));
  });

  test("an Expense not copied yet is not soft-deleted into a fragment: the whole write is refused", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx.database().ref(`${OWN_NODE}/exp-2`).remove();
    });
    expect((await deleteInBoth(MEMBER_UID, "exp-2")).status).toBe(401);
    expect(await readAdmin(`${OWN_NODE}/exp-2`)).toBeNull();
    expect((await readAdmin(`${IN_TRIP}/exp-2`)).isDeleted).toBeUndefined();
  });

  test("a non-Traveller's write is refused in both places", async () => {
    expect((await addToBoth(OUTSIDER_UID, "exp-9", expense())).status).toBe(401);
    expect((await deleteInBoth(OUTSIDER_UID, "exp-2")).status).toBe(401);
    expect(await readAdmin(`${OWN_NODE}/exp-2`)).toEqual(expense());
  });

  test("the index lets a Traveller ask for newer Expenses only, and nobody else", async () => {
    const query = `&orderBy="serverTimestamp"&startAt=`;
    expect(
      await restAs(MEMBER_UID, "GET", OWN_NODE, { query: `${query}1700000000001` })
    ).toEqual({ status: 200, data: { "exp-2": expense() } });
    expect(
      await restAs(MEMBER_UID, "GET", OWN_NODE, { query: `${query}1700000000002` })
    ).toEqual({ status: 200, data: {} });
    expect(
      (await restAs(OUTSIDER_UID, "GET", OWN_NODE, { query: `${query}1` })).status
    ).toBe(401);
  });

  const deleteTripWithAll = (uid) =>
    restAs(uid, "PATCH", "", {
      body: {
        [`trips/${TRIP_ID}`]: null,
        [`splitHistory/${TRIP_ID}`]: null,
        [`expenses/${TRIP_ID}`]: null,
      },
    });

  test("a member deletes the trip together with its Expenses and history", async () => {
    expect((await deleteTripWithAll(OUTSIDER_UID)).status).toBe(401);
    expect(await readAdmin(`expenses/${TRIP_ID}`)).not.toBeNull();
    expect((await deleteTripWithAll(MEMBER_UID)).status).toBe(200);
    for (const node of ["trips", "splitHistory", "expenses"]) {
      expect(await readAdmin(`${node}/${TRIP_ID}`)).toBeNull();
    }
  });

  test.each(["expenses", "splitHistory"])(
    "what an older app version leaves in %s is not opened by creating the trip again",
    async (leftover) => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const other = leftover === "expenses" ? "splitHistory" : "expenses";
        await ctx.database().ref("/").update({
          [`trips/${TRIP_ID}`]: null,
          [`${other}/${TRIP_ID}`]: null,
        });
      });
      const trip = { tripName: "Mine", members: { [OUTSIDER_UID]: true } };
      await assertFails(outsiderDb().ref(`/trips/${TRIP_ID}`).set(trip));
      await assertFails(outsiderDb().ref(`/${leftover}/${TRIP_ID}`).once("value"));
      await assertSucceeds(outsiderDb().ref("/trips/brand-new").set(trip));
    }
  );

  test("nobody stores Expenses for a trip that does not exist", async () => {
    await assertFails(
      memberDb().ref(`/expenses/no-trip/${MEMBER_UID}/exp-1`).set(expense())
    );
  });
});

/**
 * The app reads and writes Expenses over REST, where a missing index is a 400
 * (the SDK used above only warns and filters on the device).
 */
describe("Expense delta sync over REST", () => {
  const LEDGER = `trips/${TRIP_ID}/${CO_MEMBER_UID}/expenses`;
  const SERVER_NOW = { ".sv": "timestamp" };

  async function rest(method, pathName, { query = "", body } = {}) {
    const response = await fetch(
      `http://${EMULATOR_HOST}:${EMULATOR_PORT}/${pathName}.json?ns=${PROJECT_ID}${query}`,
      {
        method,
        headers: { Authorization: "Bearer owner" },
        body: body && JSON.stringify(body),
      }
    );
    return { status: response.status, data: await response.json() };
  }

  test("the index lets a device ask only for Expenses newer than the last one", async () => {
    const newerThan = (time) =>
      rest("GET", LEDGER, {
        query: `&orderBy="serverTimestamp"&startAt=${time + 1}`,
      });
    const older = await newerThan(1700000000000);
    expect(older.status).toBe(200);
    expect(Object.keys(older.data)).toEqual(["exp-2"]);
    expect(await newerThan(1700000000001)).toEqual({ status: 200, data: {} });
  });

  test("a field without an index is refused with the error the app looks for", async () => {
    const { status, data } = await rest("GET", LEDGER, {
      query: `&orderBy="amount"&startAt=1`,
    });
    expect(status).toBe(400);
    expect(data.error).toMatch(/index not defined/i);
  });

  test.each(["PUT", "PATCH"])("%s answers with the database's time", async (method) => {
    const { data } = await rest(method, `${LEDGER}/exp-2`, {
      body: { isDeleted: false, serverTimestamp: SERVER_NOW },
    });
    expect(data).toEqual({
      isDeleted: false,
      serverTimestamp: expect.any(Number),
    });
    const stored = await rest("GET", `${LEDGER}/exp-2`);
    expect(stored.data.serverTimestamp).toBe(data.serverTimestamp);
  });
});
