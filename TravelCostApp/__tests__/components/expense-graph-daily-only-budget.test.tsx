import * as React from "react";

import { renderWithAppProviders } from "../fixtures/app-providers";
import { makeExpense } from "../fixtures/expense";

const mockChart = jest.fn();
jest.mock("../../components/charts/PeriodBarChart", () => ({
  __esModule: true,
  default: (props: unknown) => {
    mockChart(props);
    return null;
  },
}));

import ExpenseGraph from "../../components/ExpensesOutput/ExpenseStatistics/ExpenseGraph";

const firstDay = new Date("2026-01-12T00:00:00.000Z");
const lastDay = new Date("2026-01-18T00:00:00.000Z");

function renderGraph(periodName: string, calcAmount: number, title = "") {
  const expenses = [makeExpense({ calcAmount })];
  // one range per period back, so that every bar and row has its own day
  const range = (periodsBack: number, days: number) => ({
    firstDay: new Date(firstDay.getTime() - periodsBack * days * 86400000),
    lastDay: new Date(lastDay.getTime() - periodsBack * days * 86400000),
  });
  const trip = { dailyBudget: "60", totalBudget: "0", tripCurrency: "EUR" };
  return renderWithAppProviders(
    <ExpenseGraph
      periodName={periodName}
      longerPeriodNum={0}
      startingPoint={0}
      tripCtx={trip}
      navigation={{ navigate: jest.fn() }}
      title={title}
    />,
    {
      trip,
      expenses: {
        expenses,
        getWeeklyExpenses: (back: number) => ({
          ...range(back, 7),
          weeklyExpenses: expenses,
        }),
        getMonthlyExpenses: (back: number) => ({
          ...range(back, 31),
          monthlyExpenses: expenses,
        }),
        getYearlyExpenses: (back: number) => ({
          ...range(back, 366),
          yearlyExpenses: expenses,
        }),
      },
    }
  );
}

describe("ExpenseGraph with a daily budget and no total budget", () => {
  beforeEach(() => mockChart.mockClear());

  it.each([
    ["week", 420],
    ["month", 1800],
    ["year", 21900],
  ])("judges each %s against %d", (periodName, periodBudget) => {
    const overMarks = (spend: number) => {
      const screen = renderGraph(periodName, spend);
      const marks = screen.queryAllByTestId("period-row-over-budget").length;
      const rows = screen.getAllByTestId("period-row").length;
      screen.unmount();
      return { marks, rows };
    };

    expect(overMarks(periodBudget - 10).marks).toBe(0);
    expect(mockChart).toHaveBeenLastCalledWith(
      expect.objectContaining({ budget: periodBudget })
    );

    // every period of the fixture has the same sum, so every row is over
    const over = overMarks(periodBudget + 10);
    expect(over.rows).toBeGreaterThan(0);
    expect(over.marks).toBe(over.rows);
    expect(mockChart).toHaveBeenLastCalledWith(
      expect.objectContaining({ budget: periodBudget })
    );
  });
});

describe("ExpenseGraph title and legend at large text", () => {
  it("makes the title smaller before it cuts it, and lets it grow only so far", () => {
    const screen = renderGraph("week", 10, "Last 7 weeks");

    const title = screen.getByText("Last 7 weeks");

    // It shares its line with the legend: at the largest text size
    // "Last 7 days" read "Last 7 d…".
    expect(title.props.numberOfLines).toBe(1);
    expect(title.props.adjustsFontSizeToFit).toBe(true);
    expect(title.props.minimumFontScale).toBeLessThan(1);
    expect(title.props.maxFontSizeMultiplier).toBeLessThanOrEqual(1.3);
  });

  it("holds the budget in the legend to its line", () => {
    const screen = renderGraph("week", 10, "Last 7 weeks");

    const legend = screen.getByText(/€420/);

    expect(legend.props.numberOfLines).toBe(1);
    expect(legend.props.maxFontSizeMultiplier).toBeLessThanOrEqual(1.2);
  });
});
