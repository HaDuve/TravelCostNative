import axios, { AxiosResponse } from "axios";
import {
  AXIOS_TIMEOUT_DEFAULT,
  AXIOS_TIMOUT_LONG,
  DEBUG_NO_DATA,
} from "../confAppConstants";

import { Category } from "./category";
import type { TripData } from "../types/trip";
import type { SplitHistoryEntry } from "./split-history";
import type { ExpenseData, ExpenseDataOnline } from "./expense";
import {
  readPaidBackFromOnlineRecord,
  toExpenseOnline,
} from "./expense";
import { UserData } from "../store/user-context";

import { i18n } from "../i18n/i18n";

import { Traveller } from "./traveler";
import { normalizeTravellers } from "./normalize-travellers";
import {
  getMMKVObject,
  getMMKVString,
  setMMKVObject,
  setMMKVString,
} from "../store/mmkv";
import { MMKV_KEY_PATTERNS } from "../store/mmkv-keys";
import { ExpoPushToken } from "expo-notifications";
import { getActiveTripId } from "./active-trip-id";
import safeLogError from "./error";
import { safelyParseJSON } from "./jsonParse";
import { getValidIdToken } from "./firebase-auth";
import { secureStoreGetItem } from "../store/secure-storage";
import { withAuthToken } from "./authed-request";
import {
  AuthFailureError,
  isAuthFailureError,
  isAuthRejection,
} from "./auth-failure";
import {
  getLastFetchTimestamp,
  noteFullDownload,
  setLastFetchTimestamps,
} from "./last-fetch-timestamp";
import { reportSavedExpense } from "./saved-expenses";
import {
  changeInLedgers,
  mergePlaces,
  ownLedgerPath,
  tripLedgerPath,
} from "./expense-places";
import { isLedgerCheckDue, retryLedgerCheckSoon } from "./ledger-check";
import { noteServerDate, toServerTime } from "./server-clock";
import {
  TRIP_METADATA_FIELD_KEYS,
  tripMetadataFromLeaves,
  tripMetadataPatch,
  type TripMetadataFieldKey,
} from "./trip-metadata";

const BACKEND_URL =
  "https://travelcostnative-default-rtdb.asia-southeast1.firebasedatabase.app";

// Field name for server timestamp in expense data -- needs to be updated in database.rules.json firebase backend
export const SERVER_TIMESTAMP_FIELD = "serverTimestamp";

// The database fills in its own time, so devices with a wrong clock can't
// write Expenses that others then skip.
const SERVER_NOW = { ".sv": "timestamp" };

/** AXIOS Instance */
// const Axios = axios.create({
//   baseURL: BACKEND_URL,
// });
axios.defaults.timeout = AXIOS_TIMEOUT_DEFAULT; // Set default timeout to 5 seconds

// setAxiosAccessToken moved to util/axios-config.ts to avoid circular dependency

/** Axios Logger */
axios.interceptors.request.use(
  (config) => {
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

/*
 * development decorator to time the execution of an async function
 */
export const dataResponseTime = (func) => {
  return async (...args) => {
    const start = Date.now();
    const result = await func(...args);
    const end = Date.now();
    return result;
  };
};

/**
 * Config keys the app reads from `server/`. Each is fetched as its own leaf:
 * `server/feedback` sits next to them and is not readable by Travellers, so
 * the whole `server` node cannot be read in one request.
 */
export const SERVER_CONFIG_KEYS = [
  "REVCAT_G",
  "REVCAT_A",
  "OPENAI",
  "EXCHANGE",
  "FREEEXCHANGE",
  "BRAN",
  "VEXO",
] as const;

export type ServerConfigKey = (typeof SERVER_CONFIG_KEYS)[number];

// fetch server info
export const fetchServerInfo = async (): Promise<Partial<
  Record<ServerConfigKey, string>
> | null> => {
  try {
    const authToken = await getValidIdToken();
    if (!authToken) {
      console.warn("[HTTP] No valid auth token available for fetchServerInfo");
      return null;
    }

    const responses = await Promise.all(
      SERVER_CONFIG_KEYS.map((key) =>
        axios.get(`${BACKEND_URL}/server/${key}.json?auth=${authToken}`, {
          timeout: AXIOS_TIMOUT_LONG,
        })
      )
    );

    const data: Partial<Record<ServerConfigKey, string>> = {};
    SERVER_CONFIG_KEYS.forEach((key, index) => {
      const value = responses[index]?.data;
      if (value != null) data[key] = value;
    });
    if (Object.keys(data).length === 0)
      throw new Error("No data on the server");
    return data;
  } catch (error) {
    safeLogError(error);
    return null;
  }
};

/** null: the trip has no list of its own. undefined: it could not be loaded. */
export async function fetchCategories(
  tripid: string
): Promise<Category[] | null | undefined> {
  try {
    const authToken = await getValidIdToken();
    if (!authToken) {
      console.warn("[HTTP] No valid auth token for fetchCategories");
      return undefined;
    }

    const response = await axios.get(
      `${BACKEND_URL}/trips/${tripid}/categories.json?auth=${authToken}`,
      {
        timeout: AXIOS_TIMOUT_LONG,
      }
    );
    if (response) return safelyParseJSON(response.data);
  } catch (error) {
    safeLogError(error);
  }
}

export async function deleteCategories(tripid: string) {
  try {
    const authToken = await getValidIdToken();
    if (!authToken) {
      console.warn("[HTTP] No valid auth token for deleteCategories");
      return null;
    }

    const response = await axios.delete(
      `${BACKEND_URL}/trips/${tripid}/categories.json?auth=${authToken}`
    );
    return response?.data;
  } catch (error) {
    safeLogError(error);
  }
}

export async function patchCategories(tripid: string, categories: Category[]) {
  try {
    const authToken = await getValidIdToken();
    if (!authToken) {
      console.warn("[HTTP] No valid auth token for patchCategories");
      return null;
    }

    const json = JSON.stringify(categories);
    const response = await axios.post(
      `${BACKEND_URL}/trips/${tripid}/categories.json?auth=${authToken}`,
      json
    );
    return response;
  } catch (error) {
    // log error
    safeLogError(error);
  }
}

export async function storeExpenseWithId(
  tripid: string,
  uid: string,
  id: string,
  expenseData: ExpenseData
) {
  await writeExpense(
    "storeExpenseWithId",
    "put",
    tripid,
    uid,
    id,
    toExpenseOnline(expenseData)
  );
  return id;
}

/**
 * Writes an Expense to both places in one update, timed by the database, and
 * hands that time to the ledger. "patch" only changes the given fields.
 *
 * If that is refused, one place is enough. The Trip comes first: `expenses`
 * refuses to delete or restore an Expense that is not copied there yet. Once
 * the Trip takes no Expenses anymore (#406), their own node has them all.
 */
async function writeExpense(
  context: string,
  method: "put" | "patch",
  tripid: string,
  uid: string,
  id: string,
  fields: Partial<ExpenseDataOnline>
) {
  const change = { ...fields, [SERVER_TIMESTAMP_FIELD]: SERVER_NOW };
  const inTrip = tripLedgerPath(tripid, uid);
  const inOwnNode = ownLedgerPath(tripid, uid);
  return await withAuthToken(context, async (authToken) => {
    let refusal: unknown;
    for (const ledgers of [[inTrip, inOwnNode], [inTrip], [inOwnNode]]) {
      try {
        const response = await axios.patch(
          `${BACKEND_URL}/.json?auth=${authToken}`,
          changeInLedgers(ledgers, id, change, method === "put")
        );
        const { trips, expenses } = response?.data ?? {};
        reportSavedExpense(
          id,
          trips?.[tripid]?.[uid]?.expenses?.[id] ?? expenses?.[tripid]?.[uid]?.[id]
        );
        return response;
      } catch (error) {
        if (!isAuthRejection(error)) throw error;
        refusal = error;
      }
    }
    throw refusal;
  });
}

const processExpenseResponse = (data: any): ExpenseData[] => {
  const expenses: ExpenseData[] = [];
  if (!data) return expenses;

  for (const key in data) {
    const r: ExpenseDataOnline = data[key];

    const editedTimestamp = r.editedTimestamp
      ? parseInt(r.editedTimestamp, 10)
      : 0;

    const expenseObj: ExpenseData = {
      id: key,
      amount: r.amount,
      date: new Date(r.date),
      startDate: new Date(r.startDate),
      endDate: new Date(r.endDate),
      description: r.description,
      category: r.category,
      country: r.country,
      currency: r.currency,
      whoPaid: r.whoPaid,
      uid: r.uid,
      calcAmount: r.calcAmount,
      splitType: r.splitType,
      splitList: r.splitList,
      categoryString: r.categoryString,
      duplOrSplit: r.duplOrSplit,
      rangeId: r.rangeId,
      paidBack: readPaidBackFromOnlineRecord(r),
      isSpecialExpense: r.isSpecialExpense,
      editedTimestamp: editedTimestamp,
      isDeleted: r.isDeleted || false,
      serverTimestamp: r.serverTimestamp,
    };

    // Include ALL expenses (including deleted ones) - filtering happens in MERGE
    expenses.push(expenseObj);
  }
  return expenses;
};

// serverTimestamp, with editedTimestamp for Expenses from before it existed.
function newestTimestamp(expenses: ExpenseData[]): number {
  return expenses.reduce(
    (newest, e) => Math.max(newest, e.serverTimestamp || e.editedTimestamp || 0),
    0
  );
}

/** Log tag for a database without the index that delta downloads need. */
const INDEX_MISSING_TAG = "[SYNC-INDEX-MISSING]";

function isIndexMissing(error: unknown): boolean {
  const response = (
    error as { response?: { status?: number; data?: { error?: unknown } } }
  )?.response;
  return (
    response?.status === 400 &&
    /index not defined/i.test(String(response.data?.error))
  );
}

type ExpenseDownload = { expenses: ExpenseData[]; newest: number };

/** Only what the Traveller added or changed since the last download. */
async function downloadNewExpenses(
  tripid: string,
  uid: string
): Promise<ExpenseDownload> {
  try {
    return await downloadExpenses(
      tripid,
      uid,
      getLastFetchTimestamp(tripid, uid)
    );
  } catch (error) {
    if (!isIndexMissing(error)) throw error;
    safeLogError(
      `${INDEX_MISSING_TAG} deploy database.rules.json, see docs/rtdb-rules.md. Downloading all Expenses instead.`
    );
    return downloadExpenses(tripid, uid);
  }
}

/** Log tag for a database without the rules for `expenses`. */
const EXPENSES_NODE_REFUSED_TAG = "[EXPENSES-NODE-REFUSED]";
let isExpensesNodeRefusalLogged = false;

/** Once per app start: until the deploy this is true for every download. */
function logExpensesNodeRefusal() {
  if (isExpensesNodeRefusalLogged) return;
  isExpensesNodeRefusalLogged = true;
  safeLogError(
    `${EXPENSES_NODE_REFUSED_TAG} deploy database.rules.json, see docs/rtdb-rules.md. Using the Expenses in the trip only.`
  );
}

/**
 * Downloads one Traveller's Expenses from both places, only those newer than
 * `newerThan` if given.
 */
async function downloadExpenses(
  tripid: string,
  uid: string,
  newerThan = 0
): Promise<ExpenseDownload> {
  // `startAt` is inclusive; server times are whole milliseconds.
  const query =
    newerThan > 0
      ? `orderBy="${SERVER_TIMESTAMP_FIELD}"&startAt=${newerThan + 1}&`
      : "";
  let requestedAt = 0;
  const [inTrip, inOwnNode] = await withAuthToken(
    "downloadExpenses",
    (authToken) => {
      requestedAt = Date.now();
      const download = (path: string) =>
        axios.get(`${BACKEND_URL}/${path}.json?${query}auth=${authToken}`, {
          timeout: AXIOS_TIMOUT_LONG,
        });
      return Promise.all([
        download(tripLedgerPath(tripid, uid)),
        download(ownLedgerPath(tripid, uid)).catch((error) => {
          if (isAuthRejection(error)) return null;
          throw error;
        }),
      ]);
    }
  );
  // The Trip answered, so the User is a member: only the rules are missing.
  if (!inOwnNode) logExpensesNodeRefusal();
  noteServerDate(inTrip?.headers?.date, requestedAt);
  const expenses = processExpenseResponse(
    mergePlaces(inTrip.data, inOwnNode?.data ?? null)
  );
  // An Expense dated in the future, by a device with a wrong clock, must not
  // hide the ones written since this request.
  const beforeRequest = Math.floor(toServerTime(requestedAt)) - 1;
  return { expenses, newest: Math.min(newestTimestamp(expenses), beforeRequest) };
}

// Clean callback interface for sync loading
export interface SyncLoadingCallback {
  onStart?: () => void;
  onComplete?: () => void;
}

// Single-flight: concurrent callers (online-setup retries, RecentExpenses
// polling, trip history) share one ledger download instead of stacking them.
const inFlightLedgerFetches = new Map<string, Promise<ExpenseData[]>>();

export function fetchExpensesWithUIDs(
  tripid: string,
  uidlist: string[],
  useDelta = true,
  loadingCallback?: SyncLoadingCallback
): Promise<ExpenseData[]> {
  const key = `${tripid}|${(uidlist ?? []).join(",")}|${useDelta}`;
  const pending = inFlightLedgerFetches.get(key);
  if (pending) return pending;
  const run = fetchExpensesWithUIDsOnce(
    tripid,
    uidlist,
    useDelta,
    loadingCallback
  ).finally(() => inFlightLedgerFetches.delete(key));
  inFlightLedgerFetches.set(key, run);
  return run;
}

async function fetchExpensesWithUIDsOnce(
  tripid: string,
  uidlist: string[],
  useDelta = true,
  loadingCallback?: SyncLoadingCallback
): Promise<ExpenseData[]> {
  if (!tripid || !uidlist || DEBUG_NO_DATA) return [];
  const expenses: ExpenseData[] = [];
  const newestByUid: Record<string, number> = {};
  let anyUidFailed = false;
  let firstError: unknown;
  let authFailure: AuthFailureError | undefined;

  // Notify sync start
  loadingCallback?.onStart?.();

  for (const uid of uidlist) {
    try {
      const download = await (useDelta ? downloadNewExpenses : downloadExpenses)(
        tripid,
        uid
      );
      newestByUid[uid] = download.newest;
      expenses.push(...download.expenses);
    } catch (error) {
      // withAuthToken already logged it.
      if (isAuthFailureError(error)) {
        // Every other Traveller's request would fail the same way.
        authFailure = error as AuthFailureError;
        break;
      }
      anyUidFailed = true;
      firstError ??= error;
    }
  }

  if (authFailure || anyUidFailed) retryLedgerCheckSoon(tripid);

  // An auth failure is reported, never shown as an empty ledger, and moves nothing.
  if (authFailure) {
    loadingCallback?.onComplete?.();
    throw authFailure;
  }

  // On a delta, a failing Traveller keeps their own timestamp and is caught up
  // later, without holding back the others.
  if (useDelta) setLastFetchTimestamps(tripid, newestByUid);
  else noteFullDownload(expenses, newestByUid);

  // Notify sync completion
  loadingCallback?.onComplete?.();
  // A full replace must not apply a partial ledger.
  if (anyUidFailed && !useDelta) throw firstError;
  return expenses;
}

/**
 * Updates an expense for a specific trip and user.
 * @param tripid - The ID of the trip.
 * @param uid - The ID of the user.
 * @param id - The ID of the expense.
 * @param expenseData - The updated expense data.
 * @returns A Promise that resolves to the response from the server.
 */
export async function updateExpense(
  tripid: string,
  uid: string,
  id: string,
  expenseData: ExpenseData
) {
  return await writeExpense(
    "updateExpense",
    "put",
    tripid,
    uid,
    id,
    toExpenseOnline(expenseData)
  );
}

async function splitHistoryEntryExists(
  tripid: string,
  entryId: string
): Promise<boolean> {
  try {
    const data = await withAuthToken("splitHistoryEntryExists", async (authToken) => {
      const response = await axios.get(
        `${BACKEND_URL}/splitHistory/${tripid}/${entryId}.json?auth=${authToken}`
      );
      return response.data;
    });
    return data != null;
  } catch {
    return false;
  }
}

/**
 * Appends one split history entry to a trip:
 * #### splitHistory/$tripid/$entryId.json
 * PUT at the entry's own id, so a retry cannot duplicate it. The rules are
 * create-only, so a retry of an entry that already landed is refused with
 * an auth failure, which is then treated as success. Other failures throw.
 */
export async function appendSplitHistoryEntry(
  tripid: string,
  entry: SplitHistoryEntry
): Promise<void> {
  try {
    await withAuthToken("appendSplitHistoryEntry", (authToken) =>
      axios.put(
        `${BACKEND_URL}/splitHistory/${tripid}/${entry.id}.json?auth=${authToken}`,
        entry
      )
    );
  } catch (error) {
    // Create-only rules refuse a retry of an entry that already landed: that
    // is success. Any other refusal (expired token, rules not deployed) means
    // the entry is lost, so it is surfaced (callers log it), never swallowed.
    if (isAuthFailureError(error) && (await splitHistoryEntryExists(tripid, entry.id))) {
      return;
    }
    throw error;
  }
}

export const SPLIT_HISTORY_PAGE_SIZE = 20;

export type SplitHistoryPage = {
  /** Newest first. */
  entries: SplitHistoryEntry[];
  hasMore: boolean;
};

/**
 * Reads one page of a trip's split history, newest first. Entry ids sort by
 * time, so pages are cut by key: `beforeId` is the oldest id already shown.
 */
export async function fetchSplitHistoryPage(
  tripid: string,
  {
    beforeId,
    pageSize = SPLIT_HISTORY_PAGE_SIZE,
  }: { beforeId?: string; pageSize?: number } = {}
): Promise<SplitHistoryPage> {
  // endAt is inclusive, so one extra row for the cursor; one more to know hasMore.
  const limit = pageSize + 1 + (beforeId ? 1 : 0);
  const range = beforeId ? `&endAt=${encodeURIComponent(JSON.stringify(beforeId))}` : "";
  const data = await withAuthToken("fetchSplitHistoryPage", async (authToken) => {
    const response = await axios.get(
      `${BACKEND_URL}/splitHistory/${tripid}.json?auth=${authToken}&orderBy=${encodeURIComponent(
        '"$key"'
      )}&limitToLast=${limit}${range}`
    );
    return response.data as Record<string, SplitHistoryEntry> | null;
  });
  const newestFirst = Object.values(data ?? {})
    .filter((entry) => entry && entry.id !== beforeId)
    .sort((a, b) => (a.id < b.id ? 1 : -1));
  return {
    entries: newestFirst.slice(0, pageSize),
    hasMore: newestFirst.length > pageSize,
  };
}

/**
 * Deletes an expense from a trip.
 * @param tripid - The ID of the trip.
 * @param uid - The ID of the user.
 * @param id - The ID of the expense.
 * @returns A Promise that resolves to the response from the server.
 */
export async function deleteExpense(tripid: string, uid: string, id: string) {
  // Soft delete: mark as deleted instead of removing
  return await writeExpense("deleteExpense", "patch", tripid, uid, id, {
    isDeleted: true,
  });
}

/**
 * Restores a soft-deleted expense on a trip.
 */
export async function restoreExpense(tripid: string, uid: string, id: string) {
  return await writeExpense("restoreExpense", "patch", tripid, uid, id, {
    isDeleted: false,
  });
}

/**
 * Stores the initially created User in Firebase,
 * @param uid
 * @param userData
 * @returns uid
 */
export async function storeUser(uid: string, userData: object) {
  const authToken = await getValidIdToken();
  if (!authToken) {
    console.warn("[HTTP] No valid auth token for storeUser");
    return null;
  }

  const response = await axios.put(
    `${BACKEND_URL}/users/${uid}.json?auth=${authToken}`,
    userData
  );
  const id = response.data.name;
  return id;
}

/**
 * Updates User via axios.patch given uid and userdata to patch
 */
export async function updateUser(uid: string, userData: UserData) {
  try {
    const authToken = await getValidIdToken();
    if (!authToken) {
      console.warn("[HTTP] No valid auth token for updateUser");
      throw new Error("No valid auth token");
    }

    await axios.patch(
      `${BACKEND_URL}/users/${uid}.json?auth=${authToken}`,
      userData
    );
  } catch (error) {
    throw new Error("error while updating user");
  }
}

export async function fetchUser(uid: string) {
  if (!uid) {
    safeLogError("fetchUser: uid is undefined", "http.tsx", 356);
    return null;
  }
  try {
    const authToken = await getValidIdToken();
    if (!authToken) {
      console.warn("[HTTP] No valid auth token for fetchUser");
      return null;
    }

    const response = await axios.get(
      `${BACKEND_URL}/users/${uid}.json?auth=${authToken}`,
      {
        timeout: AXIOS_TIMOUT_LONG,
      }
    );
    const userData: UserData = response.data;
    return userData;
  } catch (error) {
    safeLogError(error);
  }
}

/**
 * Trip membership is the access check in the database rules: only uids under
 * `trips/<tripid>/members` can read or write a trip. Holding the trip id (the
 * invite link) lets a signed-in user add themselves, so joining by invite keeps
 * working.
 */
const ensuredTripMemberships = new Set<string>();

function tripMembershipKey(tripid: string, uid: string) {
  return `${tripid}/${uid}`;
}

/** Test seam: forget which memberships were written this session. */
export function resetEnsuredTripMemberships() {
  ensuredTripMemberships.clear();
}

/**
 * Creates a trip. The creating Traveller is written to `members` in the same
 * request: the database rules only let a signed-in user create a trip that
 * lists them as a member.
 */
export async function storeTrip(tripData: TripData, creatorUid: string) {
  try {
    if (!creatorUid) throw new Error("storeTrip requires the creator's uid");
    const authToken = await getValidIdToken();
    if (!authToken) {
      console.warn("[HTTP] No valid auth token for storeTrip");
      throw new Error("No valid auth token");
    }

    const response = await axios.post(
      `${BACKEND_URL}/trips.json?auth=${authToken}`,
      { ...tripData, members: { [creatorUid]: true } }
    );
    const id = response.data.name;
    if (id) ensuredTripMemberships.add(tripMembershipKey(id, creatorUid));
    return id;
  } catch (error) {
    throw new Error("error while storing trip");
  }
}

export async function updateTrip(tripid: string, tripData: TripData) {
  try {
    const authToken = await getValidIdToken();
    if (!authToken) {
      console.warn("[HTTP] No valid auth token for updateTrip");
      throw new Error("No valid auth token");
    }

    const metadata = tripMetadataPatch(tripData);
    const res = await axios.patch(
      `${BACKEND_URL}/trips/${tripid}.json?auth=${authToken}`,
      metadata
    );
    if (typeof metadata.tripName === "string" && metadata.tripName.length > 0) {
      setMMKVString(MMKV_KEY_PATTERNS.TRIP_NAME(tripid), metadata.tripName);
    }
    // getTripData serves this copy for the rest of the day.
    const cachedTrip = getMMKVObject(MMKV_KEY_PATTERNS.TRIP(tripid));
    if (cachedTrip) {
      setMMKVObject(MMKV_KEY_PATTERNS.TRIP(tripid), {
        ...cachedTrip,
        ...metadata,
      });
    }
    return res;
  } catch (error) {
    throw new Error("error while updating trip");
  }
}

/**
 * PUTs a bare `true`. axios only turns objects into JSON on its own, and React
 * Native drops a body that is not text, so without the JSON header the request
 * goes out empty and the database refuses it (400 "No data supplied").
 */
const putTrue = (url: string) =>
  axios.put(url, true, { headers: { "Content-Type": "application/json" } });

/**
 * Writes `trips/<tripid>/members/<uid> = true` once per app session. Called
 * before a trip is loaded, so a Traveller whose membership predates the
 * `members` index (or was missed by the backfill) regains access on their own.
 * Returns false instead of throwing; the following read reports the failure.
 */
export async function ensureTripMembership(
  tripid: string,
  uid?: string
): Promise<boolean> {
  if (!tripid) return false;
  try {
    const memberUid = uid || (await secureStoreGetItem("uid"));
    if (!memberUid) return false;
    const key = tripMembershipKey(tripid, memberUid);
    if (ensuredTripMemberships.has(key)) return true;

    const authToken = await getValidIdToken();
    if (!authToken) {
      console.warn("[HTTP] No valid auth token for ensureTripMembership");
      return false;
    }

    await putTrue(
      `${BACKEND_URL}/trips/${tripid}/members/${memberUid}.json?auth=${authToken}`
    );
    ensuredTripMemberships.add(key);
    return true;
  } catch (error) {
    safeLogError(error);
    return false;
  }
}

/** Takes back a membership when the User does not join after all. */
export async function removeTripMembership(tripid: string, uid: string) {
  ensuredTripMemberships.delete(tripMembershipKey(tripid, uid));
  try {
    await withAuthToken("removeTripMembership", (authToken) =>
      axios.delete(
        `${BACKEND_URL}/trips/${tripid}/members/${uid}.json?auth=${authToken}`
      )
    );
  } catch {
    // withAuthToken already logged it.
  }
}

const premiumTravellersPath = (tripid: string) =>
  `${BACKEND_URL}/trips/${tripid}/premiumTravellers`;

/** Whether anyone on this Trip has Premium. Throws when the request fails. */
export async function hasPremiumTraveller(tripid: string): Promise<boolean> {
  return await withAuthToken("hasPremiumTraveller", async (authToken) => {
    const response = await axios.get(
      `${premiumTravellersPath(tripid)}.json?auth=${authToken}`,
      { timeout: AXIOS_TIMOUT_LONG }
    );
    return Object.values(response.data ?? {}).includes(true);
  });
}

/** Notes on the Trip whether this Traveller has Premium. Resolves to false when that failed. */
export async function putPremiumTraveller(
  tripid: string,
  uid: string,
  isPremium: boolean
): Promise<boolean> {
  try {
    await withAuthToken("putPremiumTraveller", (authToken) => {
      const url = `${premiumTravellersPath(tripid)}/${uid}.json?auth=${authToken}`;
      return isPremium ? putTrue(url) : axios.delete(url);
    });
    return true;
  } catch {
    // withAuthToken already logged it.
    return false;
  }
}

export async function fetchTrip(tripid: string): Promise<TripData> {
  if (!tripid) return null;
  try {
    await ensureTripMembership(tripid);
    const authToken = await getValidIdToken();
    if (!authToken) {
      console.warn("[HTTP] No valid auth token for fetchTrip");
      return null;
    }

    // Shallow only proves the trip node exists and avoids downloading Expense
    // subtrees. Per Firebase REST docs, shallow=true truncates *every* child
    // to `true` (scalars included), so metadata must be read from leaf paths.
    const shallowResponse = await axios.get(
      `${BACKEND_URL}/trips/${tripid}.json?shallow=true&auth=${authToken}`,
      {
        timeout: AXIOS_TIMOUT_LONG,
      }
    );
    if (shallowResponse.data == null) return null;

    const shallowKeys =
      typeof shallowResponse.data === "object" && shallowResponse.data !== null
        ? shallowResponse.data
        : {};
    const presentMetadataKeys = TRIP_METADATA_FIELD_KEYS.filter(
      (key) => key in shallowKeys
    );

    const [travellers, ...leafResponses] = await Promise.all([
      getTravellers(tripid),
      ...presentMetadataKeys.map((key) =>
        axios.get(
          `${BACKEND_URL}/trips/${tripid}/${key}.json?auth=${authToken}`,
          { timeout: AXIOS_TIMOUT_LONG }
        )
      ),
    ]);

    const leaves: Partial<Record<TripMetadataFieldKey, unknown>> = {};
    presentMetadataKeys.forEach((key, index) => {
      leaves[key] = leafResponses[index]?.data;
    });
    const trip = tripMetadataFromLeaves(leaves, travellers);

    if (typeof trip.tripName === "string" && trip.tripName.length > 0) {
      setMMKVString(MMKV_KEY_PATTERNS.TRIP_NAME(tripid), trip.tripName);
    }
    return trip;
  } catch (error) {
    if (isAuthFailureError(error)) throw error;
    throw new Error("error while fetching trip");
  }
}

/**
 * Deletes a trip, its split history and its Expenses in one write: the rules
 * let the history go only together with its trip. A refusal leaves out what the
 * deployed rules may not know yet, so it never keeps a User from leaving.
 */
export async function deleteTrip(tripid: string) {
  try {
    if (!tripid) throw new Error("deleteTrip: tripid is required");
    const authToken = await getValidIdToken();
    if (!authToken) {
      console.warn("[HTTP] No valid auth token for deleteTrip");
      return null;
    }

    for (const nodes of [
      ["trips", "splitHistory", "expenses"],
      ["trips", "splitHistory"],
    ]) {
      try {
        return await axios.patch(
          `${BACKEND_URL}/.json?auth=${authToken}`,
          Object.fromEntries(nodes.map((node) => [`${node}/${tripid}`, null]))
        );
      } catch (error) {
        if (!isAuthRejection(error)) throw error;
      }
    }
    return await axios.delete(
      `${BACKEND_URL}/trips/${tripid}.json?auth=${authToken}`
    );
  } catch (error) {
    safeLogError(error);
  }
}

export async function putTravelerInTrip(tripid: string, traveller: Traveller) {
  try {
    if (
      !traveller ||
      !traveller.userName ||
      !traveller.uid ||
      traveller.uid === undefined
    ) {
      throw new Error("traveller.uid is undefined");
    }

    const authToken = await getValidIdToken();
    if (!authToken) {
      console.warn("[HTTP] No valid auth token for putTravelerInTrip");
      return null;
    }

    const response = await axios.put(
      `${BACKEND_URL}/trips/${tripid}/travellers/${traveller.uid}.json?auth=${authToken}`,
      { uid: traveller.uid, userName: traveller.userName }
    );
    return response.data;
  } catch (error) {
    safeLogError(error);
  }
}

/** Remove a Traveller roster entry (Leave trip). Does not delete expenses/splits. */
export async function removeTravelerFromTrip(tripid: string, uid: string) {
  try {
    if (!tripid || !uid) {
      throw new Error("tripid and uid are required");
    }

    const authToken = await getValidIdToken();
    if (!authToken) {
      console.warn("[HTTP] No valid auth token for removeTravelerFromTrip");
      throw new Error("No valid auth token");
    }

    const response = await axios.delete(
      `${BACKEND_URL}/trips/${tripid}/travellers/${uid}.json?auth=${authToken}`
    );
    return response;
  } catch (error) {
    safeLogError(error);
    throw error;
  }
}

export type tripTravellers = {
  [key: string]: {
    uid: string;
    userName: string;
    touched: boolean;
    /** Server time of the last change; never cleared, so every device sees it. */
    touchedAt?: number;
  };
};

export async function fetchTripsTravellers(
  tripid: string
): Promise<tripTravellers> {
  try {
    const authToken = await getValidIdToken();
    if (!authToken) {
      console.warn("[HTTP] No valid auth token for fetchTripsTravellers");
      return null;
    }

    const response = await axios.get(
      `${BACKEND_URL}/trips/${tripid}/travellers.json?auth=${authToken}`,
      {
        timeout: AXIOS_TIMOUT_LONG,
      }
    );
    return response.data;
  } catch (error) {
    throw new Error("error while fetching travellers of trip");
  }
}

/**
 * Throws when the request fails: an empty roster would read as "nobody is on
 * this trip", which empties the ledger and lets a leaving Traveller delete it.
 */
async function fetchRoster(tripid: string): Promise<tripTravellers | null> {
  return await withAuthToken("fetchRoster", async (authToken) => {
    const response = await axios.get(
      `${BACKEND_URL}/trips/${tripid}/travellers.json?auth=${authToken}`,
      { timeout: AXIOS_TIMOUT_LONG }
    );
    return response.data;
  });
}

export async function getTravellers(tripid: string): Promise<Traveller[]> {
  return normalizeTravellers(await fetchRoster(tripid));
}

async function getUIDs(tripid: string): Promise<string[]> {
  const uids = Object.values((await fetchRoster(tripid)) ?? {}).map(
    (traveller) => traveller.uid
  );
  return [...new Set(uids)].filter((uid) => uid?.length > 0);
}

export async function getAllExpenses(
  tripid: string,
  uid?: string,
  useDelta = true,
  loadingCallback?: SyncLoadingCallback
) {
  const uids = await getUIDs(tripid);
  if (uids.length < 1) uids.push(uid);
  const expenses = await fetchExpensesWithUIDs(
    tripid,
    uids,
    useDelta,
    loadingCallback
  );
  return expenses;
}

export async function updateTripHistory(userId: string, newTripid: string) {
  const tripHistory = await fetchTripHistory(userId);
  if (!tripHistory) return storeTripHistory(userId, [newTripid]);
  // look for newTripid inside of oldTripHistory
  if (tripHistory.indexOf(newTripid) > -1) return;
  tripHistory.push(newTripid);

  const authToken = await getValidIdToken();
  if (!authToken) {
    console.warn("[HTTP] No valid auth token for updateTripHistory");
    return null;
  }

  return axios.put(
    `${BACKEND_URL}/users/${userId}/tripHistory.json?auth=${authToken}`,
    tripHistory
  );
}

/** Splice a trip id out of the User's Trip history (Leave trip). */
export async function removeTripFromHistory(userId: string, tripid: string) {
  const tripHistory = await fetchTripHistory(userId);
  const nextHistory = (tripHistory ?? []).filter(
    (id: string) => id !== tripid
  );
  return storeTripHistory(userId, nextHistory);
}

export async function storeTripHistory(userId: string, tripHistory: string[]) {
  try {
    const authToken = await getValidIdToken();
    if (!authToken) {
      console.warn("[HTTP] No valid auth token for storeTripHistory");
      throw new Error("No valid auth token");
    }

    const response = await axios.put(
      `${BACKEND_URL}/users/${userId}/tripHistory.json?auth=${authToken}`,
      tripHistory
    );
    return response.data;
  } catch (error) {
    throw new Error("error while storing trip history");
  }
}

export async function fetchTripHistory(userId: string) {
  try {
    const authToken = await getValidIdToken();
    if (!authToken) {
      console.warn("[HTTP] No valid auth token for fetchTripHistory");
      return null;
    }

    const response = await axios.get(
      `${BACKEND_URL}/users/${userId}/tripHistory.json?auth=${authToken}`,
      {
        timeout: AXIOS_TIMOUT_LONG,
      }
    );
    return response.data;
  } catch (error) {
    throw new Error("error while fetching trip history");
  }
}

export async function fetchCurrentTrip(userId: string) {
  try {
    const authToken = await getValidIdToken();
    if (!authToken) {
      console.warn("[HTTP] No valid auth token for fetchCurrentTrip");
      return null;
    }

    const response = await axios.get(
      `${BACKEND_URL}/users/${userId}.json?auth=${authToken}`,
      {
        timeout: AXIOS_TIMOUT_LONG,
      }
    );
    return response.data.currentTrip;
  } catch (error) {
    throw new Error("error while fetching current trip");
  }
}

export async function fetchUserName(userId: string): Promise<string> {
  try {
    const authToken = await getValidIdToken();
    if (!authToken) {
      console.warn("[HTTP] No valid auth token for fetchUserName");
      return null;
    }

    // Only `userName` is readable on another user's node.
    const response = await axios.get(
      `${BACKEND_URL}/users/${userId}/userName.json?auth=${authToken}`,
      {
        timeout: AXIOS_TIMOUT_LONG,
      }
    );
    return response.data;
  } catch (error) {
    safeLogError(error);
  }
}

export async function fetchTripName(tripId: string): Promise<string> {
  try {
    if (!tripId) return null;
    const cached = getMMKVString(MMKV_KEY_PATTERNS.TRIP_NAME(tripId));
    if (cached) return cached;

    const authToken = await getValidIdToken();
    if (!authToken) {
      console.warn("[HTTP] No valid auth token for fetchTripName");
      return null;
    }

    const response = await axios.get(
      `${BACKEND_URL}/trips/${tripId}/tripName.json?auth=${authToken}`,
      {
        timeout: AXIOS_TIMOUT_LONG,
      }
    );
    const tripName =
      typeof response.data === "string" ? response.data : response.data?.tripName;
    if (typeof tripName === "string" && tripName.length > 0) {
      setMMKVString(MMKV_KEY_PATTERNS.TRIP_NAME(tripId), tripName);
    }
    return tripName;
  } catch (error) {
    safeLogError(error);
  }
}

/**
 * Name of a trip the User was invited to; the only field readable before
 * joining. "" is a budget without a name, null means there is no such trip.
 * Throws when the request fails, so callers can tell that from a wrong code.
 */
export async function lookUpTripName(
  tripId: string
): Promise<string | null> {
  const authToken = await getValidIdToken();
  if (!authToken) throw new Error("No valid auth token");

  const response = await axios.get(
    `${BACKEND_URL}/trips/${tripId}/tripName.json?auth=${authToken}`,
    { timeout: AXIOS_TIMOUT_LONG }
  );
  return typeof response.data === "string" ? response.data : null;
}

export async function touchTraveler(
  tripid: string,
  firebaseId: string,
  isTouched: boolean
) {
  try {
    const authToken = await getValidIdToken();
    if (!authToken) {
      console.warn("[HTTP] No valid auth token for touchTraveler");
      return null;
    }

    const response = await axios.patch(
      `${BACKEND_URL}/trips/${tripid}/travellers/${firebaseId}.json?auth=${authToken}`,
      isTouched ? { touched: true, touchedAt: SERVER_NOW } : { touched: false },
      { timeout: AXIOS_TIMOUT_LONG }
    );
    return response;
  } catch (error) {
    safeLogError(error);
  }
}

export async function touchAllTravelers(
  tripid: string,
  flag: boolean,
  exceptionUid = ""
) {
  const response = await fetchTripsTravellers(tripid);
  const axios_calls = [];
  for (const firebaseIdKey in response) {
    if (!!exceptionUid && exceptionUid === response[firebaseIdKey].uid)
      continue;
    const new_axios_call = touchTraveler(tripid, firebaseIdKey, flag);
    axios_calls.push(new_axios_call);
  }
  try {
    await Promise.all(axios_calls);
  } catch (error) {
    safeLogError(error);
  }
}

export async function unTouchTraveler(tripid: string, uid: string) {
  const response = await fetchTripsTravellers(tripid);
  const axios_calls = [];
  for (const key in response) {
    if (uid !== response[key].uid) continue;
    axios_calls.push(touchTraveler(tripid, key, false));
  }
  try {
    await Promise.all(axios_calls);
  } catch (error) {
    safeLogError(error);
  }
}

export async function touchMyTraveler(tripid: string, uid: string) {
  const response = await fetchTripsTravellers(tripid);
  const axios_calls = [];
  for (const key in response) {
    if (uid !== response[key].uid) continue;
    axios_calls.push(touchTraveler(tripid, key, true));
  }
  try {
    await Promise.all(axios_calls);
  } catch (error) {
    safeLogError(error);
  }
}

/**
 * Whether this device should download the trip's new Expenses. `touched` is
 * shared by all devices of a User and cleared by the first one that downloads,
 * so each device also compares `touchedAt` with the one it last acted on.
 */
export async function fetchTravelerIsTouched(tripid: string, uid: string) {
  try {
    const allTravelersRes = await fetchTripsTravellers(tripid);
    let isTouched = false;
    let touchedAt = 0;
    for (const key in allTravelersRes) {
      const traveller = allTravelersRes[key];
      if (traveller.uid !== uid) continue;
      isTouched = isTouched || !!traveller.touched;
      touchedAt = Math.max(touchedAt, traveller.touchedAt ?? 0);
    }
    return isLedgerCheckDue(tripid, touchedAt, isTouched);
  } catch (error) {
    safeLogError(error);
    return false;
  }
}

export type localeExpoPushToken = {
  tripid?: string;
  locale?: string;
} & ExpoPushToken;

export async function storeExpoPushTokenInTrip(
  token: ExpoPushToken,
  tripid: string
) {
  if (!token) return;
  let usedTripID = tripid;
  if (!tripid || tripid.length < 1)
    usedTripID = await getActiveTripId();
  if (!usedTripID) return;

  const authToken = await getValidIdToken();
  if (!authToken) {
    console.warn("[HTTP] No valid auth token for storeExpoPushTokenInTrip");
    return null;
  }

  const localeToken: localeExpoPushToken = token;
  localeToken.tripid = usedTripID;
  localeToken.locale = i18n.locale;
  const response = await axios.get(
    `${BACKEND_URL}/trips/${usedTripID}/tokens.json?auth=${authToken}`,
    {
      timeout: AXIOS_TIMOUT_LONG,
    }
  );
  const res = response?.data;
  const keysToDelete = [];
  if (res) {
    for (const key in res) {
      const compareToken = res[key].token ?? res[key].localeToken;
      if (!compareToken) continue;
      if (localeToken.data == compareToken.data) {
        // delete all redundant tokens that have the same data as localeToken from database
        keysToDelete.push(key);
      }
    }
  }
  const axiosCalls = [];
  for (const key of keysToDelete) {
    axiosCalls.push(
      axios.delete(
        `${BACKEND_URL}/trips/${usedTripID}/tokens/${key}.json?auth=${authToken}`
      )
    );
  }

  let finalResponse: AxiosResponse = null;
  try {
    const response = await axios.post(
      `${BACKEND_URL}/trips/${usedTripID}/tokens.json?auth=${authToken}`,
      { token: localeToken }
    );
    finalResponse = response;
  } catch (error) {
    safeLogError(error, "http.tsx", 735);
  }
  try {
    await Promise.all(axiosCalls);
  } catch (error) {
    safeLogError(error);
  }
  return finalResponse;
}

export async function fetchChangelog() {
  try {
    const response = await axios.get(
      "https://raw.githubusercontent.com/HaDuve/TravelCostNative/main/TravelCostApp/changelog.txt",
      {
        timeout: AXIOS_TIMOUT_LONG,
      }
    );
    let tempText = "";
    if (response) tempText = response.data;
    return tempText;
  } catch (error) {
    safeLogError(error);
  }
}

// Feedback data interface
export interface FeedbackData {
  uid: string; // From UserContext
  feedbackString: string; // User input
  date: string; // ISO timestamp
  timestamp: number; // Unix timestamp for sorting
  userAgent?: string; // Device/app info
  version?: string; // App version
}

/**
 * Store feedback in the database
 * @param feedbackData - The feedback data to store
 * @returns Promise<string> - The Firebase-generated ID
 */
export async function storeFeedback(
  feedbackData: FeedbackData
): Promise<string> {
  try {
    const authToken = await getValidIdToken();
    if (!authToken) {
      console.warn("[HTTP] No valid auth token for storeFeedback");
      throw new Error("No valid auth token");
    }

    const response = await axios.post(
      `${BACKEND_URL}/server/feedback.json?auth=${authToken}`,
      feedbackData
    );
    return response.data.name; // Firebase-generated ID
  } catch (error) {
    safeLogError(error);
    throw new Error("error while storing feedback");
  }
}
