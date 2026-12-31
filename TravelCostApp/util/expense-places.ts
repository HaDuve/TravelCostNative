import type { ExpenseDataOnline } from "./expense";

/**
 * Expenses are moving out of the Trip node (#405). Until the last app version
 * that only knows the Trip node is gone (#406), they are stored in both places.
 * See docs/rtdb-rules.md, "Expenses in two places".
 */
export const tripLedgerPath = (tripid: string, uid: string) =>
  `trips/${tripid}/${uid}/expenses`;
export const ownLedgerPath = (tripid: string, uid: string) =>
  `expenses/${tripid}/${uid}`;

type Ledger = Record<string, ExpenseDataOnline>;

const savedAt = (expense: ExpenseDataOnline) =>
  expense.serverTimestamp || Number(expense.editedTimestamp) || 0;

/** One ledger from both places. Of an Expense in both, the newest version wins. */
export function mergePlaces(
  inTrip: Ledger | null,
  inOwnNode: Ledger | null
): Ledger {
  const merged: Ledger = { ...inTrip };
  for (const [id, expense] of Object.entries(inOwnNode ?? {})) {
    if (!merged[id] || savedAt(expense) > savedAt(merged[id])) {
      merged[id] = expense;
    }
  }
  return merged;
}

/**
 * A multi-path update that makes the same change to an Expense in both places.
 * Without `isWholeExpense` the fields it doesn't name stay as they are.
 */
export function changeInBothPlaces(
  tripid: string,
  uid: string,
  id: string,
  change: object,
  isWholeExpense: boolean
): Record<string, unknown> {
  const update: Record<string, unknown> = {};
  for (const ledger of [tripLedgerPath(tripid, uid), ownLedgerPath(tripid, uid)]) {
    if (isWholeExpense) {
      update[`${ledger}/${id}`] = change;
      continue;
    }
    for (const [field, value] of Object.entries(change)) {
      update[`${ledger}/${id}/${field}`] = value;
    }
  }
  return update;
}
