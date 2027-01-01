import { EXPENSES_LOAD_TIMEOUT } from "../confAppConstants";

/** When the app started, as far as this module can tell. */
const startedAt = Date.now();

/**
 * How long the Expense list waits before it fades in. The list of a cold
 * start gives the Trip time to load. A list that comes up later, with the
 * first Expense of a Trip, is there at once: the screen would stand empty
 * for a second.
 */
export function listEnterDelay(now: number = Date.now()): number {
  return Math.max(0, EXPENSES_LOAD_TIMEOUT - (now - startedAt));
}
