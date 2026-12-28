import {
  calculateAverageUpToDate,
  calculateDailyAverage,
  computeDynamicDailyBudget,
  getBudgetColor,
  getDailyBudgetUsage,
} from "../../util/budget";
import { makeExpense } from "../fixtures/expense";
import { GlobalStyles } from "../../constants/styles";

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date("2026-01-15T12:00:00.000Z"));
});

afterEach(() => {
  jest.useRealTimers();
});

describe("util/budget", () => {
  describe("computeDynamicDailyBudget", () => {
    it("computes remaining total budget divided by days left", () => {
      expect(
        computeDynamicDailyBudget({
          totalBudget: 2000,
          tripTotalSpent: 500,
          endDate: new Date("2026-01-20T00:00:00.000Z"),
          now: new Date("2026-01-15T12:00:00.000Z"),
        })
      ).toBeCloseTo(300, 6); // (2000-500) / 5 days
    });

    it("uses daysLeft=1 on the last day", () => {
      expect(
        computeDynamicDailyBudget({
          totalBudget: 2000,
          tripTotalSpent: 1900,
          endDate: new Date("2026-01-15T23:59:59.000Z"),
          now: new Date("2026-01-15T12:00:00.000Z"),
        })
      ).toBeCloseTo(100, 6);
    });

    it("clamps overspent trips to 0", () => {
      expect(
        computeDynamicDailyBudget({
          totalBudget: 100,
          tripTotalSpent: 150,
          endDate: new Date("2026-01-20T00:00:00.000Z"),
          now: new Date("2026-01-15T12:00:00.000Z"),
        })
      ).toBe(0);
    });

    it("returns 0 when daysLeft is 0 or negative", () => {
      expect(
        computeDynamicDailyBudget({
          totalBudget: 2000,
          tripTotalSpent: 500,
          endDate: new Date("2026-01-15T12:00:00.000Z"),
          now: new Date("2026-01-15T12:00:00.000Z"),
        })
      ).toBe(0);
    });

    it("treats midnight and end-of-day as last day (daysLeft=1)", () => {
      const now = new Date("2026-01-15T23:30:00.000Z");
      expect(
        computeDynamicDailyBudget({
          totalBudget: 2000,
          tripTotalSpent: 1900,
          endDate: new Date("2026-01-16T00:00:00.000Z"),
          now,
        })
      ).toBeCloseTo(100, 6);
      expect(
        computeDynamicDailyBudget({
          totalBudget: 2000,
          tripTotalSpent: 1900,
          endDate: new Date("2026-01-15T23:59:59.000Z"),
          now,
        })
      ).toBeCloseTo(100, 6);
    });
  });

  describe("getBudgetColor (traffic light)", () => {
    it("returns green when under budget", () => {
      expect(getBudgetColor(90, 100, 0, 0, true)).toBe(
        GlobalStyles.colors.primary500
      );
    });

    it("returns orange when over budget but average is under daily budget", () => {
      expect(getBudgetColor(110, 100, 9, 10, true)).toBe(
        GlobalStyles.colors.accent500
      );
    });

    it("returns red when over budget and average is over daily budget", () => {
      expect(getBudgetColor(110, 100, 11, 10, true)).toBe(
        GlobalStyles.colors.error300
      );
    });
  });

  describe("getBudgetColor (non-traffic light)", () => {
    it("returns red when over budget", () => {
      expect(getBudgetColor(110, 100, 0, 0, false)).toBe(GlobalStyles.colors.error300);
    });
  });

  describe("calculateDailyAverage", () => {
    it('computes "total" as trip total spent divided by days since trip start', () => {
      const expenses = [
        makeExpense({ calcAmount: 100, date: new Date("2026-01-15T12:00:00Z") }),
        makeExpense({
          id: "e2",
          calcAmount: 50,
          date: new Date("2026-01-14T12:00:00Z"),
        }),
      ];

      expect(
        calculateDailyAverage(
          "total",
          new Date("2026-01-15T12:00:00.000Z"),
          expenses,
          { startDate: "2026-01-10T00:00:00.000Z" },
          false
        )
      ).toBeCloseTo(150 / 5, 6);
    });

    it("does not count deleted expenses (total)", () => {
      const expenses = [
        makeExpense({
          id: "e1",
          calcAmount: 100,
          isDeleted: true,
          date: new Date("2026-01-14T12:00:00Z"),
        }),
        makeExpense({
          id: "e2",
          calcAmount: 50,
          date: new Date("2026-01-14T12:00:00Z"),
        }),
      ];

      expect(
        calculateDailyAverage(
          "total",
          new Date("2026-01-15T12:00:00.000Z"),
          expenses,
          { startDate: "2026-01-10T00:00:00.000Z" },
          false
        )
      ).toBeCloseTo(50 / 5, 6);
    });

    it("does not count deleted expenses (day)", () => {
      const expenses = [
        makeExpense({
          id: "e1",
          calcAmount: 100,
          isDeleted: true,
          date: new Date("2026-01-15T12:00:00Z"),
        }),
        makeExpense({
          id: "e2",
          calcAmount: 50,
          date: new Date("2026-01-15T12:00:00Z"),
        }),
      ];

      expect(
        calculateDailyAverage(
          "day",
          new Date("2026-01-15T12:00:00.000Z"),
          expenses,
          { startDate: "2026-01-10T00:00:00.000Z" },
          false
        )
      ).toBe(50);
    });

    it("does not count deleted expenses (week)", () => {
      const expenses = [
        makeExpense({
          id: "e1",
          calcAmount: 700,
          isDeleted: true,
          date: new Date("2026-01-12T12:00:00Z"),
        }),
      ];

      expect(
        calculateDailyAverage(
          "week",
          new Date("2026-01-15T12:00:00.000Z"),
          expenses,
          { startDate: "2026-01-10T00:00:00.000Z" },
          false
        )
      ).toBe(0);
    });

    it("does not count deleted expenses (month)", () => {
      const expenses = [
        makeExpense({
          id: "e1",
          calcAmount: 3000,
          isDeleted: true,
          date: new Date("2026-01-02T12:00:00Z"),
        }),
      ];

      expect(
        calculateDailyAverage(
          "month",
          new Date("2026-01-15T12:00:00.000Z"),
          expenses,
          { startDate: "2026-01-10T00:00:00.000Z" },
          false
        )
      ).toBe(0);
    });

    it("does not count deleted expenses (year)", () => {
      const expenses = [
        makeExpense({
          id: "e1",
          calcAmount: 36500,
          isDeleted: true,
          date: new Date("2025-06-01T12:00:00Z"),
        }),
      ];

      expect(
        calculateDailyAverage(
          "year",
          new Date("2026-01-15T12:00:00.000Z"),
          expenses,
          { startDate: "2025-01-01T00:00:00.000Z" },
          false
        )
      ).toBe(0);
    });
  });

  describe("calculateAverageUpToDate", () => {
    it("does not count deleted expenses (day)", () => {
      const expenses = [
        makeExpense({
          id: "e1",
          calcAmount: 100,
          isDeleted: true,
          date: new Date("2026-01-15T12:00:00Z"),
        }),
        makeExpense({
          id: "e2",
          calcAmount: 50,
          date: new Date("2026-01-15T12:00:00Z"),
        }),
      ];

      expect(
        calculateAverageUpToDate(
          "day",
          new Date("2026-01-15T12:00:00.000Z"),
          expenses,
          { startDate: "2026-01-10T00:00:00.000Z" },
          false
        )
      ).toBe(50);
    });

    it("does not count special expenses when hideSpecial=true (total)", () => {
      const expenses = [
        makeExpense({
          id: "e1",
          calcAmount: 100,
          isSpecialExpense: true,
          date: new Date("2026-01-14T12:00:00Z"),
        }),
        makeExpense({
          id: "e2",
          calcAmount: 50,
          date: new Date("2026-01-14T12:00:00Z"),
        }),
      ];

      expect(
        calculateDailyAverage(
          "total",
          new Date("2026-01-15T12:00:00.000Z"),
          expenses,
          { startDate: "2026-01-10T00:00:00.000Z" },
          true
        )
      ).toBeCloseTo(50 / 5, 6);
    });

    it('computes "total" as trip total spent divided by days since trip start (up to target date)', () => {
      const expenses = [
        makeExpense({ calcAmount: 100, date: new Date("2026-01-15T12:00:00Z") }),
        makeExpense({
          id: "e2",
          calcAmount: 50,
          date: new Date("2026-01-14T12:00:00Z"),
        }),
      ];

      expect(
        calculateAverageUpToDate(
          "total",
          new Date("2026-01-15T12:00:00.000Z"),
          expenses,
          { startDate: "2026-01-10T00:00:00.000Z" },
          false
        )
      ).toBeCloseTo(150 / 5, 6);
    });

    it('computes "week" as average daily spend per week (up to target date)', () => {
      const expenses = [
        makeExpense({
          calcAmount: 70,
          date: new Date("2026-01-12T12:00:00Z"), // Mon
        }),
      ];

      expect(
        calculateAverageUpToDate(
          "week",
          new Date("2026-01-18T12:00:00.000Z"), // Sun, week is complete
          expenses,
          { startDate: "2026-01-10T00:00:00.000Z" },
          false
        )
      ).toBeCloseTo(10, 6); // 70/7
    });

    it('computes "month" as average daily spend per month (up to target date)', () => {
      const expenses = [
        makeExpense({
          calcAmount: 300,
          date: new Date("2026-01-02T12:00:00Z"),
        }),
      ];

      expect(
        calculateAverageUpToDate(
          "month",
          new Date("2026-01-31T12:00:00.000Z"),
          expenses,
          { startDate: "2026-01-01T00:00:00.000Z" },
          false
        )
      ).toBeCloseTo(10, 6); // 300/30
    });

    it('computes "year" as average daily spend per year (up to target date)', () => {
      const expenses = [
        makeExpense({
          calcAmount: 3650,
          date: new Date("2025-06-01T12:00:00Z"),
        }),
      ];

      expect(
        calculateAverageUpToDate(
          "year",
          new Date("2025-12-31T12:00:00.000Z"),
          expenses,
          { startDate: "2025-01-01T00:00:00.000Z" },
          false
        )
      ).toBeCloseTo(10, 6); // 3650/365
    });
  });

  describe("getDailyBudgetUsage", () => {
    // Ten calendar days: 6 to 15 January 2026.
    const trip = {
      dailyBudget: 60,
      startDate: "2026-01-06",
      endDate: "2026-02-28",
      now: new Date("2026-01-15T12:00:00.000Z"),
    };
    const spend = (calcAmount: number, day: string, extra = {}) =>
      makeExpense({
        calcAmount,
        date: new Date(`${day}T12:00:00.000Z`),
        ...extra,
      });

    it("is exactly 1 when the average equals the daily budget, counting today", () => {
      expect(
        getDailyBudgetUsage({ ...trip, expenses: [spend(600, "2026-01-08")] })
      ).toBeCloseTo(1, 6);
    });

    it("does not count prepaid later days", () => {
      expect(
        getDailyBudgetUsage({
          ...trip,
          expenses: [spend(300, "2026-01-08"), spend(5000, "2026-01-20")],
        })
      ).toBeCloseTo(0.5, 6);
    });

    it("skips deleted expenses, and special expenses only when hidden", () => {
      const expenses = [
        spend(300, "2026-01-08"),
        spend(900, "2026-01-08", { isDeleted: true }),
        spend(600, "2026-01-08", { isSpecialExpense: true }),
      ];
      expect(getDailyBudgetUsage({ ...trip, expenses })).toBeCloseTo(1.5, 6);
      expect(
        getDailyBudgetUsage({ ...trip, expenses, hideSpecial: true })
      ).toBeCloseTo(0.5, 6);
    });

    it("stops at the end date of an ended trip", () => {
      expect(
        getDailyBudgetUsage({
          ...trip,
          endDate: "2026-01-10",
          expenses: [spend(600, "2026-01-08")],
        })
      ).toBeCloseTo(2, 6); // 600 over 5 days
    });

    it("keeps counting while expenses are added after the end date", () => {
      expect(
        getDailyBudgetUsage({
          ...trip,
          endDate: "2026-01-10",
          expenses: [spend(540, "2026-01-08"), spend(60, "2026-01-15")],
        })
      ).toBeCloseTo(1, 6);
    });

    it("is 0 before the trip starts", () => {
      expect(
        getDailyBudgetUsage({
          ...trip,
          startDate: "2026-02-01",
          expenses: [spend(600, "2026-01-08")],
        })
      ).toBe(0);
    });

    it("starts at the earliest expense when the trip has no start date", () => {
      expect(
        getDailyBudgetUsage({
          ...trip,
          startDate: "",
          expenses: [spend(240, "2026-01-12"), spend(60, "2026-01-14")],
        })
      ).toBeCloseTo(300 / 4 / 60, 6);
    });
  });
});
