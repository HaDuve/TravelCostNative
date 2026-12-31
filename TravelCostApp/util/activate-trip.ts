import type { TripData } from "../types/trip";
import { cacheAllExpensesData, type ExpenseData } from "./expense";
import type { Traveller } from "./traveler";
import { ACTIVE_TRIP_ID_KEY } from "./active-trip-id";
import { hydrateTrip } from "./hydrate-trip";
import { normalizeTravellers } from "./normalize-travellers";
import { isAuthFailureError } from "./auth-failure";
import safeLogError from "./error";
import {
  clearLastFetchTimestamp,
  startDeltasAfterFullDownload,
} from "./last-fetch-timestamp";

export type ActivateTripDeps = {
  uid: string;
  /** Optional already-known trip payload (e.g. just-saved form data). */
  tripData?: TripData;
  /** Prior Active trip fields — used to roll back context on partial failure. */
  previousTripSnapshot?: TripData | null;
  /** Prior expense set — restored on partial failure so the ledger does not drift. */
  previousExpensesSnapshot?: ExpenseData[] | null;
  fetchTrip: (tripid: string) => Promise<TripData>;
  getTravellers: (tripid: string) => Promise<Traveller[]>;
  getAllExpenses: (
    tripid: string,
    uid: string,
    useDelta?: boolean
  ) => Promise<ExpenseData[]>;
  updateUser: (
    uid: string,
    userData: { currentTrip: string }
  ) => Promise<unknown>;
  secureStoreGetItem: (key: string) => Promise<string | null>;
  secureStoreSetItem: (key: string, value: string) => Promise<unknown>;
  setCurrentTrip: (tripid: string, trip: TripData) => Promise<unknown>;
  saveTripDataInStorage: (tripData: TripData) => Promise<void>;
  saveTravellersInStorage: (travellers: Traveller[]) => Promise<unknown>;
  setExpenses: (expenses: ExpenseData[]) => void;
  setExpensesCache: (expenses: ExpenseData[]) => void;
  setFreshlyCreatedTo: (value: boolean) => void | Promise<unknown>;
};

export class TripNotFoundError extends Error {
  constructor(tripid: string) {
    super(`activateTrip: trip not found (${tripid})`);
    this.name = "TripNotFoundError";
  }
}

/**
 * After a failed activation at app start: whether to go on with the trip saved
 * on this device. A dropped request is no reason to sign the User out.
 */
export function canStartFromSavedTrip(
  error: unknown,
  savedTrip: TripData | null,
  tripid: string
): boolean {
  if (isAuthFailureError(error)) return false;
  if ((error as Error)?.name === "TripNotFoundError") return false;
  return !!savedTrip && (savedTrip.tripid ?? tripid) === tripid;
}

/**
 * Owns the full Active trip transition: persist authoritative id, mirror to
 * server + TripContext, hydrate, load Traveller roster, replace expenses.
 * Partial failure restores prior secure/server/context/expenses so stores do
 * not disagree; the error is rethrown (not swallowed).
 */
export async function activateTrip(
  tripid: string,
  deps: ActivateTripDeps
): Promise<{ tripid: string; tripData: TripData }> {
  if (!tripid) {
    throw new Error("activateTrip requires a tripid");
  }

  const previousActiveTripId = await deps.secureStoreGetItem(ACTIVE_TRIP_ID_KEY);

  const rawTrip = deps.tripData ?? (await deps.fetchTrip(tripid));
  if (!rawTrip) {
    throw new TripNotFoundError(tripid);
  }

  const [rosterRaw, expenses] = await Promise.all([
    deps.getTravellers(tripid),
    // Full ledger required: replace must not apply a delta-sized subset.
    deps.getAllExpenses(tripid, deps.uid, false),
  ]);
  const roster = normalizeTravellers(rosterRaw);

  const hydratedTrip = hydrateTrip({
    ...rawTrip,
    tripid: rawTrip.tripid ?? tripid,
    travellers: roster,
  });

  let committed = false;
  try {
    await deps.secureStoreSetItem(ACTIVE_TRIP_ID_KEY, tripid);
    try {
      // Server currentTrip is only a mirror of the authoritative secure id.
      // A failed PATCH must not discard the ledger just downloaded: callers
      // retry failed activations, so a fatal mirror error re-downloads every
      // Traveller's expenses in a loop.
      await deps.updateUser(deps.uid, { currentTrip: tripid });
    } catch (mirrorError) {
      safeLogError(mirrorError, "activate-trip.ts");
    }
    await deps.setCurrentTrip(tripid, hydratedTrip);
    await deps.saveTripDataInStorage(hydratedTrip);
    await deps.saveTravellersInStorage(roster);
    deps.setExpenses(expenses);
    deps.setExpensesCache(expenses);
    await deps.setFreshlyCreatedTo(false);
    committed = true;
    startDeltasAfterFullDownload(tripid, expenses);
  } catch (error) {
    if (!committed) {
      await rollbackActivateTrip(tripid, previousActiveTripId, deps);
    }
    throw error;
  }

  // My Budgets shows the trip we leave from today's copy: without this one it
  // would miss what was added while the trip was active.
  const previousExpenses = deps.previousExpensesSnapshot;
  if (
    previousActiveTripId &&
    previousActiveTripId !== tripid &&
    previousExpenses?.length
  ) {
    cacheAllExpensesData(previousActiveTripId, previousExpenses);
  }
  return { tripid, tripData: hydratedTrip };
}

export type LastKnownActiveTrip = {
  tripData: TripData;
  roster: Traveller[];
  expenses: ExpenseData[];
};

/**
 * Offline / last-known boot: route through activateTrip with cached payloads
 * and a no-op server mirror so stores stay aligned without network.
 */
export async function activateTripFromLastKnown(
  tripid: string,
  lastKnown: LastKnownActiveTrip,
  deps: Omit<
    ActivateTripDeps,
    "tripData" | "fetchTrip" | "getTravellers" | "getAllExpenses" | "updateUser"
  > &
    Partial<Pick<ActivateTripDeps, "updateUser">>
): Promise<{ tripid: string; tripData: TripData }> {
  return activateTrip(tripid, {
    ...deps,
    tripData: lastKnown.tripData,
    fetchTrip: async () => lastKnown.tripData,
    getTravellers: async () => lastKnown.roster,
    getAllExpenses: async () => lastKnown.expenses,
    updateUser: deps.updateUser ?? (async () => {}),
  });
}

async function rollbackActivateTrip(
  attemptedTripid: string,
  previousActiveTripId: string | null,
  deps: ActivateTripDeps
): Promise<void> {
  if (!previousActiveTripId || previousActiveTripId === attemptedTripid) {
    return;
  }

  try {
    await deps.secureStoreSetItem(ACTIVE_TRIP_ID_KEY, previousActiveTripId);
    await deps.updateUser(deps.uid, { currentTrip: previousActiveTripId });

    if (deps.previousTripSnapshot) {
      const previous = hydrateTrip({
        ...deps.previousTripSnapshot,
        tripid: deps.previousTripSnapshot.tripid ?? previousActiveTripId,
      });
      await deps.setCurrentTrip(previousActiveTripId, previous);
      await deps.saveTripDataInStorage(previous);
      const previousRoster = normalizeTravellers(previous.travellers);
      await deps.saveTravellersInStorage(previousRoster);
    }

    if (deps.previousExpensesSnapshot) {
      // The snapshot can miss what a delta has added to the ledger since.
      clearLastFetchTimestamp(previousActiveTripId);
      deps.setExpenses(deps.previousExpensesSnapshot);
      deps.setExpensesCache(deps.previousExpensesSnapshot);
    }
  } catch {
    // Best-effort rollback; original error still surfaces to the caller.
  }
}
