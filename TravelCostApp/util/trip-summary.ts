import type { TripData } from "../types/trip";
import { daysBetween } from "./date";
import { type ExpenseData, getExpensesSum } from "./expense";

export type TravellerAndCost = {
  traveller: string;
  cost: number;
};

export type TripsSummary = {
  numberOfTrips: number;
  totalCost: number;
  currency: string;
  travellersAndTheirCosts: TravellerAndCost[];
  countries: string[];
  numberOfDays: number;
  totalBudget: number;
  averageCostPerDay: number;
  averageCostPerMonth: number;
  averageCostPerYear: number;
  averageCostPerCountry: number;
  averageCostPerTrip: number;
  averageCostPerTraveller: number;
};

export type SummaryTrip = { trip: TripData; expenses: ExpenseData[] };

/** Days travelled so far; NaN when the trip has no dates. */
function travelledDays(trip: TripData, now: Date): number {
  const start = new Date(trip.startDate);
  const end = new Date(trip.endDate);
  return daysBetween(now < end ? now : end, now < start ? now : start);
}

/** What each traveller carries: their splits, or all they paid alone. */
function expenseCosts(expense: ExpenseData): TravellerAndCost[] {
  if (!expense.splitList?.length) {
    return [{ traveller: expense.whoPaid, cost: Number(expense.calcAmount) }];
  }
  return expense.splitList.map((split) => {
    const rate = expense.calcAmount / expense.amount || split.rate || 1;
    return { traveller: split.userName, cost: Number(split.amount) * rate };
  });
}

/** Adds up trips that share one home currency. */
export function summarizeTrips(
  trips: SummaryTrip[],
  now: Date = new Date()
): TripsSummary {
  const costs = new Map<string, TravellerAndCost>();
  const countries = new Set<string>();
  let totalCost = 0;
  let totalBudget = 0;
  let numberOfDays = 0;

  for (const { trip, expenses } of trips) {
    totalCost += getExpensesSum(expenses) || 0;
    totalBudget += Number(trip.totalBudget) || 0;
    numberOfDays += travelledDays(trip, now);
    for (const expense of expenses) {
      const country = expense.country?.toLowerCase().trim();
      if (country) countries.add(country);
      for (const { traveller, cost } of expenseCosts(expense)) {
        const key = traveller?.toLowerCase().trim();
        if (!key || isNaN(cost)) continue;
        const entry = costs.get(key) ?? { traveller, cost: 0 };
        costs.set(key, { ...entry, cost: entry.cost + cost });
      }
    }
  }

  const averageCostPerDay = totalCost / numberOfDays;
  return {
    numberOfTrips: trips.length,
    totalCost: +totalCost.toFixed(2),
    currency: trips[0]?.trip.tripCurrency ?? "",
    travellersAndTheirCosts: [...costs.values()],
    countries: [...countries],
    numberOfDays,
    totalBudget: +totalBudget.toFixed(2),
    averageCostPerDay: +averageCostPerDay.toFixed(2),
    averageCostPerMonth: +(averageCostPerDay * 30).toFixed(2),
    averageCostPerYear: +(averageCostPerDay * 365).toFixed(2),
    averageCostPerCountry: +(totalCost / countries.size).toFixed(2),
    averageCostPerTrip: +(totalCost / trips.length).toFixed(2),
    averageCostPerTraveller: +(totalCost / costs.size).toFixed(2),
  };
}
