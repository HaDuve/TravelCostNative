import type { TripData } from "../types/trip";
import { computeDynamicDailyBudget, getDailyBudgetUsage } from "./budget";
import { hasDailyBudget, hasTotalBudget } from "./budget-free";
import { type ExpenseData, getExpensesSum } from "./expense";
import { normalizeTravellers } from "./normalize-travellers";
import type { Traveller } from "./traveler";

/** What a budget card in My Budgets shows; also what is cached for it. */
export type TripCard = {
  tripName: string;
  isImplicitDefault: boolean;
  tripCurrency: string;
  totalBudget: string;
  dailyBudget: string;
  travellers: Traveller[];
  sumOfExpenses: number;
  expenseCount: number;
  /** Share of the budget that is used; above 1 is over budget. */
  progress: number;
};

export type TripCardSource = {
  trip: TripData;
  expenses: ExpenseData[];
  travellers: Traveller[];
};

/** Without a total budget, average daily spend is held against the daily one. */
function budgetUsage(
  trip: TripData,
  expenses: ExpenseData[],
  sumOfExpenses: number,
  now: Date,
  hideSpecial: boolean
): number {
  if (hasTotalBudget(trip)) return sumOfExpenses / Number(trip.totalBudget);
  if (!hasDailyBudget(trip)) return 0;
  return getDailyBudgetUsage({
    expenses,
    dailyBudget: Number(trip.dailyBudget),
    startDate: trip.startDate,
    endDate: trip.endDate,
    now,
    hideSpecial,
  });
}

function dailyBudgetToday(
  trip: TripData,
  sumOfExpenses: number,
  now: Date
): string {
  if (!trip.isDynamicDailyBudget || !trip.endDate) {
    return trip.dailyBudget ?? "";
  }
  return computeDynamicDailyBudget({
    totalBudget: Number(trip.totalBudget),
    tripTotalSpent: sumOfExpenses,
    endDate: new Date(trip.endDate),
    now,
  }).toFixed(2);
}

export function buildTripCard(
  { trip, expenses, travellers }: TripCardSource,
  { now, hideSpecial }: { now: Date; hideSpecial: boolean }
): TripCard {
  const sumOfExpenses = getExpensesSum(expenses) || 0;
  return {
    tripName: trip.tripName ?? "",
    isImplicitDefault: trip.isImplicitDefault === true,
    tripCurrency: trip.tripCurrency ?? "",
    totalBudget: trip.totalBudget ?? "",
    dailyBudget: dailyBudgetToday(trip, sumOfExpenses, now),
    travellers: normalizeTravellers(travellers),
    sumOfExpenses,
    expenseCount: expenses.length,
    progress: budgetUsage(trip, expenses, sumOfExpenses, now, hideSpecial),
  };
}
