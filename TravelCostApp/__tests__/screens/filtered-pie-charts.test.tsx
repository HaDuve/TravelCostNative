import * as React from "react";
import { fireEvent, within } from "@testing-library/react-native";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light" },
}));

// Stub the heavy chart contents so this test isolates how the screen switches
// between its views (each chart is its own unit). Every stub leaves a mark that
// says which view is on screen.
function mockView(name: string) {
  return function MockView() {
    const { View } = jest.requireActual("react-native");
    const ReactActual = jest.requireActual("react");
    return ReactActual.createElement(View, { testID: `view-${name}` });
  };
}
jest.mock(
  "../../components/ExpensesOutput/ExpenseStatistics/ExpenseCategories",
  () => mockView("categories")
);
jest.mock(
  "../../components/ExpensesOutput/ExpenseStatistics/ExpenseTravellers",
  () => mockView("travellers")
);
jest.mock(
  "../../components/ExpensesOutput/ExpenseStatistics/ExpenseCountries",
  () => mockView("countries")
);
jest.mock(
  "../../components/ExpensesOutput/ExpenseStatistics/ExpenseCurrencies",
  () => mockView("currencies")
);
jest.mock("../../screens/FilteredExpenses", () => mockView("expenses"));

import FilteredPieCharts from "../../screens/FilteredPieCharts";
import { renderWithAppProviders } from "../fixtures/app-providers";
import { makeExpense } from "../fixtures/expense";
import { toExpenseNavigationDtos } from "../../util/expense-navigation-dto";
import { i18n } from "../../i18n/i18n";

const VIEWS = ["categories", "travellers", "countries", "currencies", "expenses"];

function renderScreen(routeOverrides: Record<string, unknown> = {}) {
  const navigation = { navigate: jest.fn(), pop: jest.fn(), goBack: jest.fn() };
  const route = {
    params: {
      expenses: toExpenseNavigationDtos([makeExpense({ id: "e1" })]),
      dayString: "May 2026",
      noList: false,
      ...routeOverrides,
    },
  };
  const screen = renderWithAppProviders(
    <FilteredPieCharts navigation={navigation as any} route={route as any} />
  );
  return { screen, navigation };
}

type Screen = ReturnType<typeof renderScreen>["screen"];

const tab = (screen: Screen, name: string) =>
  screen.getByTestId(`filtered-pie-charts-tab-${name}`);

/** The one view on screen, and the one tab marked as selected. */
function expectActiveView(screen: Screen, name: string, views = VIEWS) {
  views.forEach((view) => {
    const isActive = view === name;
    expect(screen.queryAllByTestId(`view-${view}`)).toHaveLength(
      isActive ? 1 : 0
    );
    expect(tab(screen, view).props.accessibilityState).toEqual({
      selected: isActive,
    });
  });
}

describe("FilteredPieCharts views", () => {
  it("offers one named tab per view and opens on the categories", () => {
    const { screen } = renderScreen();

    VIEWS.forEach((view) => {
      expect(within(tab(screen, view)).getByText(i18n.t(view))).toBeTruthy();
    });
    expect(
      screen.getByTestId("filtered-pie-charts-tabs").props.accessibilityRole
    ).toBe("tablist");
    expectActiveView(screen, "categories");
  });

  it("shows the view of the tab that was pressed, in any order", () => {
    const { screen } = renderScreen();

    ["currencies", "travellers", "expenses", "countries", "categories"].forEach(
      (view) => {
        fireEvent.press(tab(screen, view));
        expectActiveView(screen, view);
      }
    );
  });

  it("stays on the view when its own tab is pressed again", () => {
    const { screen } = renderScreen();

    fireEvent.press(tab(screen, "countries"));
    fireEvent.press(tab(screen, "countries"));

    expectActiveView(screen, "countries");
  });

  it("has no expenses tab when noList is set", () => {
    const { screen } = renderScreen({ noList: true });
    const charts = VIEWS.filter((view) => view !== "expenses");

    expect(screen.queryByTestId("filtered-pie-charts-tab-expenses")).toBeNull();
    fireEvent.press(tab(screen, "currencies"));
    expectActiveView(screen, "currencies", charts);
    expect(screen.queryByTestId("view-expenses")).toBeNull();
  });

  it("renders when route params omit expenses", () => {
    const { screen } = renderScreen({ expenses: undefined });

    expectActiveView(screen, "categories");
    // nothing to add an Expense next to
    expect(screen.queryByTestId("add-expense-here")).toBeNull();
  });

  it("names the period in the header and closes with the X", () => {
    const { screen, navigation } = renderScreen();

    expect(
      within(screen.getByTestId("filtered-pie-charts-header")).getByText(
        "May 2026"
      )
    ).toBeTruthy();

    fireEvent.press(screen.getByTestId("filtered-pie-charts-close"));

    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });

  it("keeps adding an Expense as the one action in the footer", () => {
    const { screen } = renderScreen();

    const stack = screen.getByTestId("action-row-stack");
    const testIds = React.Children.toArray(stack.props.children).map(
      (child: React.ReactElement) => child.props.testID
    );

    expect(testIds).toEqual(["add-expense-here"]);
    expect(screen.getByText(i18n.t("addExp"))).toBeTruthy();
  });
});
