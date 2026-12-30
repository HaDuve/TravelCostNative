/**
 * Decides per device when to download a trip's new Expenses. Kept in memory:
 * after a restart the first check is always due.
 */

// Catches changes nobody announced, e.g. from an app version without
// `touchedAt` whose `touched` flag another device already cleared.
export const LEDGER_RECHECK_MS = 5 * 60_000;
// After a download that failed, also for a single Traveller.
export const LEDGER_RETRY_MS = 30_000;

type LedgerCheck = { touchedAt: number; nextCheckAt: number };
const checks = new Map<string, LedgerCheck>();

/** Call once per poll; a due check counts as done when this returns true. */
export function isLedgerCheckDue(
  tripid: string,
  touchedAt: number,
  isTouched: boolean
): boolean {
  const now = Date.now();
  const last = checks.get(tripid);
  const isDue =
    isTouched ||
    !last ||
    touchedAt !== last.touchedAt ||
    now >= last.nextCheckAt;
  if (isDue) {
    checks.set(tripid, { touchedAt, nextCheckAt: now + LEDGER_RECHECK_MS });
  }
  return isDue;
}

export function retryLedgerCheckSoon(tripid: string): void {
  const last = checks.get(tripid);
  if (last) last.nextCheckAt = Date.now() + LEDGER_RETRY_MS;
}
