/** The database's own time for the version of an Expense it just saved. */
export type SavedExpense = {
  id: string;
  serverTimestamp: number;
  isDeleted: boolean;
  /** Missing after a delete or undo, which don't send it. */
  editedTimestamp?: number;
};

// Kept because an Expense can be saved before the ledger shows the change:
// a new one is added, and an undone delete shown, only after sending it.
const latestSaves = new Map<string, SavedExpense>();

type Listener = (id: string) => void;
let listener: Listener | null = null;

/** The ledger registers this to take over the database's times. */
export function setSavedExpenseListener(next: Listener | null): void {
  listener = next;
}

export function latestSaveOf(id: string): SavedExpense | undefined {
  return latestSaves.get(id);
}

/** `record` is the database's answer to a write, server values filled in. */
export function reportSavedExpense(
  id: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  record: any
): void {
  if (typeof record?.serverTimestamp !== "number") return;
  latestSaves.set(id, {
    id,
    serverTimestamp: record.serverTimestamp,
    isDeleted: !!record.isDeleted,
    editedTimestamp: record.editedTimestamp
      ? Number(record.editedTimestamp)
      : undefined,
  });
  listener?.(id);
}
