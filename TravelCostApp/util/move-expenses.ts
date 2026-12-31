import type { ExpenseData } from "./expense";
import type { TripData } from "../types/trip";
import { AXIOS_TIMEOUT_DEFAULT } from "../confAppConstants";
import { getMMKVObject, MMKV_KEY_PATTERNS } from "../store/mmkv";
import safeLogError from "./error";
import { hydrateTrip } from "./hydrate-trip";
import { fetchTrip, touchAllTravelers } from "./http";
import {
  deleteExpenseOnlineOffline,
  storeExpenseOnlineOffline,
} from "./offline-queue";
import {
  buildSplitHistoryEntry,
  type SplitHistoryAuthor,
} from "./split-history";

export type MoveExpensesParams = {
  /** The selected Expenses, all on `fromTripid` (the **Active trip**). */
  expenses: ExpenseData[];
  fromTripid: string;
  toTripid: string;
  isOnline: boolean;
  expenseCtx: {
    expenses?: ExpenseData[];
    deleteExpense: (id: string) => void;
  };
  /** What split history needs to know about `fromTripid`. */
  history: {
    tripCurrency: string;
    isPaidTimestamp?: number;
    author: SplitHistoryAuthor;
  };
};

/** The trip as it is on the server, or null when that fails or takes too long. */
async function fetchTripBriefly(tripid: string): Promise<TripData | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const giveUp = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), AXIOS_TIMEOUT_DEFAULT);
  });
  try {
    return await Promise.race([fetchTrip(tripid), giveUp]);
  } catch (error) {
    safeLogError(error, "move-expenses.ts fetchTripBriefly");
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Currency and **Settlement** of the trip the Expenses go to. Offline this is
 * the copy saved when the trip was last shown. Null when neither is there.
 */
async function loadTargetTrip(
  tripid: string,
  isOnline: boolean
): Promise<TripData | null> {
  let trip = isOnline ? await fetchTripBriefly(tripid) : null;
  trip = hydrateTrip(trip ?? getMMKVObject(MMKV_KEY_PATTERNS.TRIP(tripid)));
  return trip?.tripCurrency ? trip : null;
}

/** The selected days of one **Ranged expense** belong together. */
function groupByRange(expenses: ExpenseData[]): ExpenseData[][] {
  const groups = new Map<string, ExpenseData[]>();
  for (const expense of expenses) {
    const key = expense.rangeId ? `range:${expense.rangeId}` : `id:${expense.id}`;
    groups.set(key, [...(groups.get(key) ?? []), expense]);
  }
  return [...groups.values()];
}

/**
 * Moves **Expenses** to another **Trip**: a copy is added there, then the
 * original is deleted. Both Split Summaries change, so both Trips get a split
 * history entry ("added" there, "deleted" here), one per Expense or per
 * **Ranged expense**, carried by the first of its saves.
 * One Expense that cannot be moved does not stop the others.
 */
export async function moveExpensesToTrip({
  expenses,
  fromTripid,
  toTripid,
  isOnline,
  expenseCtx,
  history,
}: MoveExpensesParams): Promise<{ failed: number }> {
  const targetTrip = await loadTargetTrip(toTripid, isOnline);
  const rangeSiblings = expenseCtx.expenses ?? expenses;
  let failed = 0;

  for (const group of groupByRange(expenses)) {
    const { description } = group[0];
    // Copies: storing gives them new ids, and the originals still have to be
    // found under their own. A ranged day keeps its date, because its
    // startDate is the first day of the whole range.
    const moved = group.map((expense) => ({
      ...expense,
      date: expense.rangeId ? expense.date : expense.startDate,
    }));
    const deletedEntry = buildSplitHistoryEntry({
      kind: "deleted",
      description,
      before: group,
      after: [],
      rangeSiblings,
      ...history,
    });
    const addedEntry = targetTrip
      ? buildSplitHistoryEntry({
          kind: "added",
          description,
          before: [],
          after: moved,
          rangeSiblings,
          tripCurrency: targetTrip.tripCurrency,
          isPaidTimestamp: targetTrip.isPaidTimestamp,
          author: history.author,
        })
      : null;

    for (const [index, expense] of group.entries()) {
      try {
        await storeExpenseOnlineOffline(
          {
            type: "add",
            expense: {
              tripid: toTripid,
              uid: expense.uid,
              expenseData: moved[index],
            },
            ...(index === 0 && addedEntry ? { historyEntry: addedEntry } : {}),
          },
          isOnline,
          toTripid
        );
        expenseCtx.deleteExpense(expense.id);
        await deleteExpenseOnlineOffline(
          {
            type: "delete",
            expense: { tripid: fromTripid, uid: expense.uid, id: expense.id },
            ...(index === 0 && deletedEntry
              ? { historyEntry: deletedEntry }
              : {}),
          },
          isOnline,
          // Not the Active trip, which can change while this runs.
          fromTripid
        );
      } catch (error) {
        safeLogError(error, "move-expenses.ts moveExpensesToTrip");
        failed++;
      }
    }
  }

  try {
    await touchAllTravelers(fromTripid, true);
    await touchAllTravelers(toTripid, true);
  } catch (error) {
    // The Expenses are moved or queued; other devices only hear of it later.
    safeLogError(error, "move-expenses.ts touchAllTravelers");
  }
  return { failed };
}
