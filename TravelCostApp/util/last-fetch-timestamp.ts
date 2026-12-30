import { getMMKVString, MMKV_KEY_PATTERNS, setMMKVString } from "../store/mmkv";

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

/** Where the Traveller's next delta download starts, 0 to download everything. */
export function getLastFetchTimestamp(tripid: string, uid: string): number {
  return readTimestamps(tripid)[uid] ?? 0;
}

/** Remembers the newest Expense per Traveller; 0 leaves theirs unchanged. */
export function setLastFetchTimestamps(
  tripid: string,
  newestByUid: LastFetchTimestamps
): void {
  // An Expense dated in the future must not hide the ones written until then.
  const now = Date.now();
  const timestamps = readTimestamps(tripid);
  for (const [uid, newest] of Object.entries(newestByUid)) {
    if (newest > 0) timestamps[uid] = Math.min(newest, now);
  }
  setMMKVString(
    MMKV_KEY_PATTERNS.LAST_FETCH(tripid),
    JSON.stringify(timestamps)
  );
}

/** Makes the next download of the trip a full one. */
export function clearLastFetchTimestamp(tripid: string): void {
  setMMKVString(MMKV_KEY_PATTERNS.LAST_FETCH(tripid), "{}");
}
