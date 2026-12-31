import { getMMKVString, MMKV_KEY_PATTERNS, setMMKVString } from "../store/mmkv";
import type { ExpenseData } from "./expense";

/**
 * Per trip and Traveller, the time of the newest Expense this device has
 * downloaded. Stored in MMKV as { [uid]: timestamp }.
 */
type LastFetchTimestamps = Record<string, number>;

function readTimestamps(tripid: string): LastFetchTimestamps {
  try {
    const stored = getMMKVString(MMKV_KEY_PATTERNS.LAST_FETCH(tripid));
    const parsed = stored ? JSON.parse(stored) : null;
    // Older versions stored a single number for the whole trip, which may have
    // skipped Expenses: start over with a full download.
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (error) {
    console.error("Error reading last fetch timestamps:", error);
    return {};
  }
}

/** The next delta download asks for newer Expenses only; 0 downloads everything. */
export function getLastFetchTimestamp(tripid: string, uid: string): number {
  return readTimestamps(tripid)[uid] ?? 0;
}

/** Remembers the newest Expense per Traveller; 0 leaves theirs unchanged. */
export function setLastFetchTimestamps(
  tripid: string,
  newestByUid: LastFetchTimestamps
): void {
  const timestamps = readTimestamps(tripid);
  for (const [uid, newest] of Object.entries(newestByUid)) {
    if (newest > 0) timestamps[uid] = newest;
  }
  setMMKVString(
    MMKV_KEY_PATTERNS.LAST_FETCH(tripid),
    JSON.stringify(timestamps)
  );
}

// The newest Expense per Traveller in each full download.
const fullDownloads = new WeakMap<ExpenseData[], LastFetchTimestamps>();

export function noteFullDownload(
  expenses: ExpenseData[],
  newestByUid: LastFetchTimestamps
): void {
  fullDownloads.set(expenses, newestByUid);
}

/**
 * Call once a full download has replaced the ledger on this device. Any earlier,
 * and deltas would skip Expenses that the ledger doesn't show yet.
 */
export function startDeltasAfterFullDownload(
  tripid: string,
  expenses: ExpenseData[]
): void {
  const newestByUid = fullDownloads.get(expenses);
  if (newestByUid) setLastFetchTimestamps(tripid, newestByUid);
}

/** Makes the next download of the trip a full one. */
export function clearLastFetchTimestamp(tripid: string): void {
  setMMKVString(MMKV_KEY_PATTERNS.LAST_FETCH(tripid), "{}");
}
