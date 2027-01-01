import * as React from "react";

jest.mock("../../util/currencyExchange", () => ({
  getRate: jest.fn(async () => 1),
}));

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light" },
}));

const mockToastShow = jest.fn();
jest.mock("react-native-toast-message", () => ({
  __esModule: true,
  default: {
    show: (...args: unknown[]) => mockToastShow(...args),
    hide: jest.fn(),
  },
}));

import { fireEvent, within } from "@testing-library/react-native";
import { Modal, StyleSheet } from "react-native";
import * as Progress from "react-native-progress";

import { i18n } from "../../i18n/i18n";
import ExpensesSummary from "../../components/ExpensesOutput/ExpensesSummary";
import { GlobalStyles } from "../../constants/styles";
import { Colors, Radius } from "../../constants/theme";
import { shadowRegressionStyles } from "../../styles/shadow-regression-styles";
import { makeExpense } from "../fixtures/expense";
import { renderWithAppProviders } from "../fixtures/app-providers";

describe("ExpensesSummary", () => {
  beforeEach(() => {
    mockToastShow.mockClear();
  });

  it("shows the period expense total in Trip currency", () => {
    const expenses = [makeExpense({ calcAmount: 75, amount: 75 })];

    const screen = renderWithAppProviders(
      <ExpensesSummary expenses={expenses} periodName="month" />,
      {
        wrapNavigation: false,
        expenses: {
          expenses,
          getRecentExpenses: () => expenses,
        },
      }
    );

    expect(screen.getByText(/75/)).toBeTruthy();
  });

  it("wraps a long heading beside the budget status instead of cutting it", () => {
    const expenses = [makeExpense({ calcAmount: 75, amount: 75 })];

    const screen = renderWithAppProviders(
      <ExpensesSummary expenses={expenses} periodName="month" />,
      {
        wrapNavigation: false,
        trip: { dailyBudget: "45", totalBudget: "3500" },
        expenses: {
          expenses,
          getRecentExpenses: () => expenses,
        },
      }
    );

    // "Diesen Monat ausgegeben" needs a second line on a phone
    expect(screen.getByTestId("expenses-summary-heading").props.numberOfLines).toBe(2);
    expect(screen.getByTestId("expenses-summary-status")).toBeTruthy();
  });

  it("still shows summary when leftover gate flag is set on an Active trip", () => {
    const expenses = [makeExpense({ calcAmount: 40, amount: 40 })];

    const screen = renderWithAppProviders(
      <ExpensesSummary expenses={expenses} periodName="month" />,
      {
        wrapNavigation: false,
        user: { freshlyCreated: true },
        expenses: {
          expenses,
          getRecentExpenses: () => expenses,
        },
        trip: {
          tripid: "t-implicit",
          tripCurrency: "EUR",
          isImplicitDefault: true,
          travellers: ["Alice"],
        },
      }
    );

    expect(screen.getByTestId("expenses-summary-pressable")).toBeTruthy();
    expect(screen.getByText(/40/)).toBeTruthy();
  });

  it("hides progress when the Active trip is budget-free", () => {
    const expenses = [makeExpense({ calcAmount: 40, amount: 40 })];

    const screen = renderWithAppProviders(
      <ExpensesSummary expenses={expenses} periodName="month" />,
      {
        wrapNavigation: false,
        expenses: {
          expenses,
          getRecentExpenses: () => expenses,
        },
        trip: {
          tripid: "t-implicit",
          tripCurrency: "EUR",
          isImplicitDefault: true,
          dailyBudget: "0",
          totalBudget: "0",
          travellers: ["Alice"],
        },
      }
    );

    expect(screen.getByTestId("expenses-summary-pressable")).toBeTruthy();
    expect(screen.queryByTestId("expenses-summary-progress")).toBeNull();
  });

  it("hides total progress for daily-only trips", () => {
    const expenses = [makeExpense({ calcAmount: 40, amount: 40 })];

    const screen = renderWithAppProviders(
      <ExpensesSummary expenses={expenses} periodName="total" />,
      {
        wrapNavigation: false,
        expenses: {
          expenses,
          getRecentExpenses: () => expenses,
        },
        trip: {
          dailyBudget: "50",
          totalBudget: "0",
          travellers: ["Alice"],
        },
      }
    );

    expect(screen.getByTestId("expenses-summary-pressable")).toBeTruthy();
    expect(screen.queryByTestId("expenses-summary-progress")).toBeNull();
  });

  it("hides period progress for total-only trips", () => {
    const expenses = [makeExpense({ calcAmount: 40, amount: 40 })];

    const screen = renderWithAppProviders(
      <ExpensesSummary expenses={expenses} periodName="month" />,
      {
        wrapNavigation: false,
        expenses: {
          expenses,
          getRecentExpenses: () => expenses,
        },
        trip: {
          dailyBudget: "0",
          totalBudget: "2000",
          travellers: ["Alice"],
        },
      }
    );

    expect(screen.getByTestId("expenses-summary-pressable")).toBeTruthy();
    expect(screen.queryByTestId("expenses-summary-progress")).toBeNull();
  });

  it("is a white card with the shadow and the wide corners of a lead card", () => {
    const expenses = [makeExpense({ calcAmount: 75, amount: 75 })];

    const screen = renderWithAppProviders(
      <ExpensesSummary expenses={expenses} periodName="month" />,
      {
        wrapNavigation: false,
        expenses: {
          expenses,
          getRecentExpenses: () => expenses,
        },
      }
    );

    const pressable = screen.getByTestId("expenses-summary-pressable");
    const flat = StyleSheet.flatten(pressable.props.style) as Record<
      string,
      unknown
    >;
    const card = StyleSheet.flatten(
      shadowRegressionStyles.expensesSummaryContainer
    ) as Record<string, unknown>;

    expect(flat.backgroundColor).toBe(Colors.surface);
    expect(flat.borderRadius).toBe(Radius.xl);
    expect(flat.shadowColor).toBe(card.shadowColor);
    expect(flat.shadowOpacity).toBe(card.shadowOpacity);
    // the sum and the meter read from the left edge, like the lists below
    expect(flat.alignItems).toBeUndefined();
  });

  it("opens the budget overview modal on press and dismisses via close", () => {
    const expenses = [makeExpense({ calcAmount: 75, amount: 75 })];

    const screen = renderWithAppProviders(
      <ExpensesSummary expenses={expenses} periodName="month" />,
      {
        wrapNavigation: false,
        expenses: {
          expenses,
          getRecentExpenses: () => expenses,
        },
      },
    );

    expect(screen.queryByTestId("budget-overview-close")).toBeNull();

    fireEvent.press(screen.getByTestId("expenses-summary-pressable"));

    expect(screen.getByTestId("budget-overview-close")).toBeTruthy();

    fireEvent.press(screen.getByTestId("budget-overview-close"));

    expect(screen.queryByTestId("budget-overview-close")).toBeNull();
  });

  it("titles the dialog with what it shows, not with the name of a tab", () => {
    const expenses = [makeExpense({ calcAmount: 75, amount: 75 })];
    const screen = renderWithAppProviders(
      <ExpensesSummary expenses={expenses} periodName="month" />,
      {
        wrapNavigation: false,
        expenses: { expenses, getRecentExpenses: () => expenses },
      },
    );

    fireEvent.press(screen.getByTestId("expenses-summary-pressable"));

    expect(screen.getByRole("header", { name: i18n.t("budget") })).toBeTruthy();
    expect(screen.queryByText(i18n.t("overview"))).toBeNull();
  });

  it("shows per-traveller budget bars in the overview modal", () => {
    const expenses = [makeExpense({ calcAmount: 75, amount: 75 })];

    const screen = renderWithAppProviders(
      <ExpensesSummary expenses={expenses} periodName="month" />,
      {
        wrapNavigation: false,
        expenses: {
          expenses,
          getRecentExpenses: () => expenses,
        },
      },
    );

    fireEvent.press(screen.getByTestId("expenses-summary-pressable"));

    expect(
      screen.getByText(new RegExp(i18n.t("budgetPerTraveller"))),
    ).toBeTruthy();
    expect(screen.getByText("Alice")).toBeTruthy();
    expect(screen.getByText("Bob")).toBeTruthy();
    expect(
      mockToastShow.mock.calls.some(
        (call) => (call[0] as { type?: string }).type === "budgetOverview",
      ),
    ).toBe(false);
  });

  it("dismisses the budget overview modal when the backdrop is pressed", () => {
    const expenses = [makeExpense({ calcAmount: 75, amount: 75 })];

    const screen = renderWithAppProviders(
      <ExpensesSummary expenses={expenses} periodName="month" />,
      {
        wrapNavigation: false,
        expenses: {
          expenses,
          getRecentExpenses: () => expenses,
        },
      },
    );

    fireEvent.press(screen.getByTestId("expenses-summary-pressable"));
    fireEvent.press(screen.getByTestId("budget-overview-backdrop"));

    expect(screen.queryByTestId("budget-overview-close")).toBeNull();
  });

  it("shows spent and budget instead of an empty card for a single traveller", () => {
    const expenses = [makeExpense({ calcAmount: 50, amount: 50 })];

    const screen = renderWithAppProviders(
      <ExpensesSummary expenses={expenses} periodName="month" />,
      {
        wrapNavigation: false,
        trip: { travellers: [{ uid: "u1", userName: "Alice" }] },
        expenses: {
          expenses,
          getRecentExpenses: () => expenses,
        },
      },
    );

    fireEvent.press(screen.getByTestId("expenses-summary-pressable"));

    expect(screen.getByTestId("budget-overview-close")).toBeTruthy();
    expect(
      screen.queryByText(new RegExp(i18n.t("budgetPerTraveller"))),
    ).toBeNull();
    expect(screen.getByText(/50.* \/ .*\d/)).toBeTruthy();
  });

  it("hides total progress when total budget is unset (MAX sentinel)", () => {
    const expenses = [makeExpense({ calcAmount: 50, amount: 50 })];

    const screen = renderWithAppProviders(
      <ExpensesSummary expenses={expenses} periodName="total" />,
      {
        wrapNavigation: false,
        trip: {
          totalBudget: "3435973836",
          dailyBudget: "50",
          travellers: [{ uid: "u1", userName: "Alice" }],
        },
        expenses: {
          expenses,
          getRecentExpenses: () => expenses,
        },
      },
    );

    expect(screen.getByTestId("expenses-summary-pressable")).toBeTruthy();
    expect(screen.queryByTestId("expenses-summary-progress")).toBeNull();
  });

  it("dismisses the budget overview modal on Android back", () => {
    const expenses = [makeExpense({ calcAmount: 75, amount: 75 })];

    const screen = renderWithAppProviders(
      <ExpensesSummary expenses={expenses} periodName="month" />,
      {
        wrapNavigation: false,
        expenses: {
          expenses,
          getRecentExpenses: () => expenses,
        },
      },
    );

    fireEvent.press(screen.getByTestId("expenses-summary-pressable"));
    fireEvent(screen.UNSAFE_getByType(Modal), "requestClose");

    expect(screen.queryByTestId("budget-overview-close")).toBeNull();
  });

  describe("daily budget without a total budget", () => {
    const { primary500, accent500, error300 } = GlobalStyles.colors;

    // Thursday; the week view covers Monday 12 to Sunday 18 January.
    beforeEach(() => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date("2026-01-15T12:00:00.000Z"));
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    function renderWeek({
      thisWeek,
      lastWeek = 0,
      totalBudget = "0",
      trafficLightBudgetColors = true,
    }: {
      thisWeek: number;
      lastWeek?: number;
      totalBudget?: string;
      trafficLightBudgetColors?: boolean;
    }) {
      const weekExpenses = [
        makeExpense({
          id: "this-week",
          calcAmount: thisWeek,
          date: new Date("2026-01-14T12:00:00.000Z"),
        }),
      ];
      const expenses = [
        ...weekExpenses,
        makeExpense({
          id: "last-week",
          calcAmount: lastWeek,
          date: new Date("2026-01-07T12:00:00.000Z"),
        }),
      ];
      const screen = renderWithAppProviders(
        <ExpensesSummary expenses={weekExpenses} periodName="week" />,
        {
          wrapNavigation: false,
          trip: { dailyBudget: "60", totalBudget, startDate: "2026-01-01" },
          expenses: { expenses, getRecentExpenses: () => weekExpenses },
          settings: { settings: { trafficLightBudgetColors } },
        },
      );
      return { screen, bar: screen.UNSAFE_getByType(Progress.Bar) };
    }

    it.each(["0", "", "3435973836"])(
      "is green with real progress within the period budget (total %p)",
      (totalBudget) => {
        const { bar } = renderWeek({ thisWeek: 105, totalBudget });

        expect(bar.props.color).toBe(primary500);
        expect(bar.props.progress).toBeCloseTo(105 / 420);
        expect(bar.props.unfilledColor).toBe(Colors.sunken);
      },
    );

    it("is orange over the period budget while the average stays within the daily budget", () => {
      const { bar } = renderWeek({ thisWeek: 500, lastWeek: 100 });

      expect(bar.props.color).toBe(accent500);
    });

    it("is red when the period budget and the daily average are both exceeded", () => {
      const { bar } = renderWeek({ thisWeek: 500, lastWeek: 480 });

      expect(bar.props.color).toBe(error300);
    });

    it("is red over the period budget when traffic light colors are off", () => {
      const { bar } = renderWeek({
        thisWeek: 500,
        lastWeek: 100,
        trafficLightBudgetColors: false,
      });

      expect(bar.props.color).toBe(error300);
    });

    it("shows the scaled budget per Nomad and colored bars in the overview", () => {
      const { screen } = renderWeek({ thisWeek: 500, lastWeek: 480 });

      fireEvent.press(screen.getByTestId("expenses-summary-pressable"));

      expect(
        screen.getByText(
          new RegExp(`${i18n.t("budgetPerTraveller")}: €210 / `),
        ),
      ).toBeTruthy();
      // on the card's status mark and in the overview
      expect(
        within(screen.getByTestId("expenses-summary-status")).getByText(
          i18n.t("trafficLightOverBudgetAndAverage"),
        ),
      ).toBeTruthy();
      expect(
        screen.getAllByText(
          new RegExp(i18n.t("trafficLightOverBudgetAndAverage")),
        ),
      ).toHaveLength(2);
    });
  });
});
