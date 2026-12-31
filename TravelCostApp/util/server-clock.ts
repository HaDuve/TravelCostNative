/** Database time minus this device's clock, as of the last Expense download. */
let offsetMs = 0;

/**
 * Compares this device's clock with the `Date` header of a database response.
 * Without a readable header the last known offset stays.
 */
export function noteServerDate(dateHeader: unknown, requestedAt: number): void {
  const serverDate = Date.parse(String(dateHeader));
  if (Number.isNaN(serverDate)) return;
  // The database wrote the header, in whole seconds, some time between the
  // request and now. Within that margin the device's clock counts as right.
  const lowest = serverDate - Date.now();
  const highest = serverDate + 999 - requestedAt;
  offsetMs = lowest <= 0 && highest >= 0 ? 0 : (lowest + highest) / 2;
}

/** A time from this device's clock, in database time. */
export function toServerTime(deviceTime: number): number {
  return deviceTime + offsetMs;
}
