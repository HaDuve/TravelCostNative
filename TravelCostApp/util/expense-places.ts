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

/**
 * The newest version of an Expense that is in both places. Deleting or undoing
 * one that is missing in the Trip leaves a fragment there: a fragment changes
 * the other version instead of replacing it.
 */
function newestVersion(
  inTrip: ExpenseDataOnline,
  inOwnNode: ExpenseDataOnline
): ExpenseDataOnline {
  const [older, newer] =
    savedAt(inOwnNode) > savedAt(inTrip)
      ? [inTrip, inOwnNode]
      : [inOwnNode, inTrip];
  const isWhole = newer.amount != null && newer.date != null;
  return isWhole ? newer : { ...older, ...newer };
}

/** One ledger from both places, each Expense once in its newest version. */
export function mergePlaces(
  inTrip: Ledger | null,
  inOwnNode: Ledger | null
): Ledger {
  const merged: Ledger = { ...inTrip };
  for (const [id, expense] of Object.entries(inOwnNode ?? {})) {
    merged[id] = merged[id] ? newestVersion(merged[id], expense) : expense;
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
