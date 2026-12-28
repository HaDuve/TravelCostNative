import type { TripData } from "../../types/trip";
import { buildTripCard } from "../../util/trip-card";
import { makeExpense } from "../fixtures/expense";

const travellers = [{ uid: "u1", userName: "Alice" }];
const now = new Date("2026-01-05T12:00:00.000Z");

function card(trip: TripData, amounts: number[] = []) {
  const expenses = amounts.map((calcAmount) =>
    makeExpense({ calcAmount, date: new Date("2026-01-03") })
  );
  return buildTripCard(
    { trip: { tripCurrency: "EUR", ...trip }, expenses, travellers },
    { now, hideSpecial: false }
  );
}

describe("buildTripCard", () => {
  it("holds the total spent against the total budget", () => {
    expect(card({ totalBudget: "200" }, [100, 150])).toMatchObject({
      sumOfExpenses: 250,
      expenseCount: 2,
      progress: 1.25,
    });
  });

  it("uses no budget at all for a budget-free trip", () => {
    expect(card({ totalBudget: "0", dailyBudget: "0" }, [100]).progress).toBe(
      0
    );
  });

  it("holds the average day against a daily-only budget", () => {
    const { progress } = card(
      { dailyBudget: "50", startDate: "2026-01-01", endDate: "2026-01-10" },
      [100]
    );
    expect(progress).toBeGreaterThan(0);
    expect(progress).toBeLessThan(1);
  });

  it("spreads what is left over the days that are left, by the trip's own end date", () => {
    const { dailyBudget } = card(
      {
        totalBudget: "1000",
        dailyBudget: "100",
        isDynamicDailyBudget: true,
        startDate: "2026-01-01",
        endDate: "2026-01-10",
      },
      [400]
    );
    expect(dailyBudget).toBe("120.00");
  });
});
