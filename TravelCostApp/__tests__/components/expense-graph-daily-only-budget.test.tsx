import * as React from "react";
import { StyleSheet } from "react-native";

import { GlobalStyles } from "../../constants/styles";
import { renderWithAppProviders } from "../fixtures/app-providers";
import { makeExpense } from "../fixtures/expense";

const mockChart = jest.fn();
jest.mock("../../components/ExpensesOverview/ExpenseChart", () => ({
  __esModule: true,
  default: (props: unknown) => {
    mockChart(props);
    return null;
  },
}));

import ExpenseGraph from "../../components/ExpensesOutput/ExpenseStatistics/ExpenseGraph";

const firstDay = new Date("2026-01-12T00:00:00.000Z");
const lastDay = new Date("2026-01-18T00:00:00.000Z");

function renderGraph(periodName: string, calcAmount: number) {
  const expenses = [makeExpense({ calcAmount })];
  const range = { firstDay, lastDay };
  const trip = { dailyBudget: "60", totalBudget: "0", tripCurrency: "EUR" };
  return renderWithAppProviders(
    <ExpenseGraph
      periodName={periodName}
      longerPeriodNum={0}
      startingPoint={0}
      tripCtx={trip}
      navigation={{ navigate: jest.fn() }}
    />,
    {
      trip,
      expenses: {
        expenses,
        getWeeklyExpenses: () => ({ ...range, weeklyExpenses: expenses }),
        getMonthlyExpenses: () => ({ ...range, monthlyExpenses: expenses }),
        getYearlyExpenses: () => ({ ...range, yearlyExpenses: expenses }),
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
    const colorOf = (spend: number) => {
      const screen = renderGraph(periodName, spend);
      const [amount] = screen.getAllByText(
        `€${spend.toLocaleString("en-US")}`
      );
      const color = StyleSheet.flatten(amount.props.style).color;
      screen.unmount();
      return color;
    };

    expect(colorOf(periodBudget - 10)).toBe(GlobalStyles.colors.primary500);
    expect(colorOf(periodBudget + 10)).toBe(GlobalStyles.colors.error300);
    expect(mockChart).toHaveBeenLastCalledWith(
      expect.objectContaining({ budget: periodBudget })
    );
  });
});
