import type { TripData } from "../../types/trip";
import { summarizeTrips } from "../../util/trip-summary";
import { makeExpense } from "../fixtures/expense";

const trip: TripData = {
  tripCurrency: "EUR",
  totalBudget: "1000",
  startDate: "2026-01-01",
  endDate: "2026-01-11",
};
const now = new Date("2026-06-01");

describe("summarizeTrips", () => {
  it("adds up costs, budgets, days and countries of several trips", () => {
    const summary = summarizeTrips(
      [
        {
          trip,
          expenses: [makeExpense({ calcAmount: 60, country: "Japan" })],
        },
        {
          trip,
          expenses: [
            makeExpense({ calcAmount: 30, country: "japan " }),
            makeExpense({ calcAmount: 10, country: "Laos" }),
          ],
        },
      ],
      now
    );

    expect(summary).toMatchObject({
      numberOfTrips: 2,
      totalCost: 100,
      totalBudget: 2000,
      numberOfDays: 20,
      averageCostPerDay: 5,
      averageCostPerTrip: 50,
      countries: ["japan", "laos"],
      currency: "EUR",
    });
  });

  it("counts a nomad once when the name is written differently", () => {
    const { travellersAndTheirCosts } = summarizeTrips(
      [
        {
          trip,
          expenses: [
            makeExpense({ whoPaid: "Mai", calcAmount: 10, splitList: [] }),
            makeExpense({ whoPaid: "mai ", calcAmount: 5, splitList: [] }),
          ],
        },
      ],
      now
    );

    expect(travellersAndTheirCosts).toEqual([{ traveller: "Mai", cost: 15 }]);
  });

  it("splits an Expense by what each nomad carries, in the home currency", () => {
    const { travellersAndTheirCosts } = summarizeTrips(
      [
        {
          trip,
          expenses: [
            makeExpense({
              amount: 200,
              calcAmount: 100,
              splitList: [
                { userName: "Mai", amount: 150 },
                { userName: "Jonas", amount: 50 },
              ],
            }),
          ],
        },
      ],
      now
    );

    expect(travellersAndTheirCosts).toEqual([
      { traveller: "Mai", cost: 75 },
      { traveller: "Jonas", cost: 25 },
    ]);
  });
});
