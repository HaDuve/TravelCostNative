import { MAX_JS_NUMBER } from "../confAppConstants";
import type { TripData } from "../types/trip";

type BudgetFields = Pick<TripData, "dailyBudget" | "totalBudget">;

/** True when a total budget amount is set and usable as a spending cap. */
export function hasTotalBudget(
  trip: Pick<TripData, "totalBudget"> | null | undefined
): boolean {
  if (!trip) return false;
  const raw = trip.totalBudget;
  if (raw === undefined || raw === null || raw === "") return false;
  const asString = String(raw);
  if (asString === "0") return false;
  const n = Number(asString);
  if (Number.isNaN(n) || n <= 0) return false;
  if (n >= MAX_JS_NUMBER) return false;
  return true;
}

/** True when a daily budget amount is set and usable as a daily target. */
export function hasDailyBudget(
  trip: Pick<TripData, "dailyBudget"> | null | undefined
): boolean {
  if (!trip) return false;
  const raw = trip.dailyBudget;
  if (raw === undefined || raw === null || raw === "") return false;
  const asString = String(raw);
  if (asString === "0") return false;
  const n = Number(asString);
  if (Number.isNaN(n) || n <= 0) return false;
  return true;
}

/**
 * Budget-free: neither total nor daily budget is set.
 * Progress / over-budget UI must stay hidden until at least one is set.
 */
export function isBudgetFree(trip: BudgetFields | null | undefined): boolean {
  return !hasTotalBudget(trip) && !hasDailyBudget(trip);
}

/**
 * Whether the ExpensesSummary progress bar applies for this period.
 * Daily-only trips skip total progress; total-only trips skip period/daily bars.
 */
export function periodProgressApplies(
  trip: BudgetFields | null | undefined,
  periodName: string
): boolean {
  if (isBudgetFree(trip)) return false;
  if (periodName === "total") return hasTotalBudget(trip);
  return hasDailyBudget(trip);
}

const DAYS_PER_PERIOD: Record<string, number> = {
  day: 1,
  week: 7,
  month: 30,
  year: 365,
};

/**
 * Budget to judge a period's spend against: the daily budget scaled to the
 * period, never above the total budget when one is set. "total" is the total
 * budget itself. 0 when no budget applies to the period.
 */
export function getPeriodBudget(
  trip: BudgetFields | null | undefined,
  periodName: string
): number {
  const total = hasTotalBudget(trip) ? Number(trip?.totalBudget) : undefined;
  if (periodName === "total") return total ?? 0;
  if (!hasDailyBudget(trip)) return 0;
  const scaled =
    Number(trip?.dailyBudget) * (DAYS_PER_PERIOD[periodName] ?? 1);
  return total === undefined ? scaled : Math.min(scaled, total);
}
