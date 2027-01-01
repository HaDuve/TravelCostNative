import * as React from "react";
import { fireEvent, within } from "@testing-library/react-native";
import { DateTime } from "luxon";

const mockNavigation: {
  pop: jest.Mock;
  navigate: jest.Mock;
  goBack: jest.Mock;
  getState?: () => { routes: { key: string }[] };
} = {
  pop: jest.fn(),
  navigate: jest.fn(),
  goBack: jest.fn(),
};
jest.mock("@react-navigation/native", () => {
  const actual = jest.requireActual("@react-navigation/native");
  return {
    ...actual,
    useNavigation: () => mockNavigation,
  };
});

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: "Light" },
}));

const mockExpensesOutput = jest.fn(() => null);
jest.mock("../../components/ExpensesOutput/ExpensesOutput", () => ({
  __esModule: true,
  default: (props: unknown) => {
    mockExpensesOutput(props);
    return null;
  },
}));

import FilteredExpenses from "../../screens/FilteredExpenses";
import { renderWithAppProviders } from "../fixtures/app-providers";
import { makeExpense } from "../fixtures/expense";
import { toExpenseNavigationDtos } from "../../util/expense-navigation-dto";
import { i18n } from "../../i18n/i18n";
import { toShortFormat } from "../../util/date";

describe("FilteredExpenses route params", () => {
  beforeEach(() => {
    mockExpensesOutput.mockClear();
    mockNavigation.goBack.mockClear();
    mockNavigation.navigate.mockClear();
    delete mockNavigation.getState;
  });

  it("hydrates serializable expense DTOs from route params for list rendering", () => {
    const expenses = [
      makeExpense({
        id: "older",
        date: new Date("2026-01-01T00:00:00.000Z"),
      }),
      makeExpense({
        id: "newer",
        date: new Date("2026-01-15T00:00:00.000Z"),
      }),
    ];

    renderWithAppProviders(
      <FilteredExpenses
        route={{
          params: {
            expenses: toExpenseNavigationDtos(expenses),
            dayString: "Jan 2026",
            showSumForTravellerName: "Alice",
          },
        }}
      />
    );

    expect(mockExpensesOutput).toHaveBeenCalledWith(
      expect.objectContaining({
        isFiltered: true,
        showSumForTravellerName: "Alice",
        expenses: expect.arrayContaining([
          expect.objectContaining({
            id: "older",
            date: new Date("2026-01-01T00:00:00.000Z"),
          }),
          expect.objectContaining({
            id: "newer",
            date: new Date("2026-01-15T00:00:00.000Z"),
          }),
        ]),
      })
    );

    expect(
      mockExpensesOutput.mock.calls[0][0].expenses.map(
        (exp: { id: string }) => exp.id
      )
    ).toEqual(["older", "newer"]);
  });

  it("renders an empty filtered list when route params omit expenses", () => {
    renderWithAppProviders(
      <FilteredExpenses
        route={{
          params: {
            dayString: "Empty",
          },
        }}
      />
    );

    expect(mockExpensesOutput).toHaveBeenCalledWith(
      expect.objectContaining({
        isFiltered: true,
        expenses: [],
      })
    );
  });

  it("keeps adding an Expense as the one action in the footer", () => {
    const expenses = [
      makeExpense({
        id: "earlier",
        date: new Date("2026-03-05T00:00:00.000Z"),
      }),
    ];

    const screen = renderWithAppProviders(
      <FilteredExpenses
        route={{
          params: {
            expenses: toExpenseNavigationDtos(expenses),
            dayString: "Mar 2026",
          },
        }}
      />
    );

    const stack = screen.getByTestId("action-row-stack");
    const testIds = React.Children.toArray(stack.props.children).map(
      (child: React.ReactElement) => child.props.testID
    );

    expect(testIds).toEqual(["add-expense-here"]);
  });

  it("names what is listed in the header, which goes one step back", () => {
    const screen = renderWithAppProviders(
      <FilteredExpenses
        route={{
          params: {
            expenses: toExpenseNavigationDtos([makeExpense({ id: "e1" })]),
            dayString: "Mar 2026 · €120.00",
          },
        }}
      />
    );
    const header = screen.getByTestId("filtered-expenses-header");

    // what is listed, and its sum on a line of its own
    expect(within(header).getByText("Mar 2026").props.accessibilityRole).toBe(
      "header"
    );
    expect(
      within(header).getByTestId("modal-screen-header-subtitle").props.children
    ).toBe("€120.00");
    expect(within(header).getByTestId("icon-chevron-back")).toBeTruthy();

    fireEvent.press(screen.getByTestId("filtered-expenses-back"));

    expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
  });

  it("gives a title without a sum both lines of the header", () => {
    const screen = renderWithAppProviders(
      <FilteredExpenses
        route={{
          params: {
            expenses: toExpenseNavigationDtos([makeExpense({ id: "e1" })]),
            dayString: "Alice owes Bob €12.50",
          },
        }}
      />
    );
    const header = screen.getByTestId("filtered-expenses-header");

    expect(
      within(header).getByText("Alice owes Bob €12.50").props.numberOfLines
    ).toBe(2);
    expect(
      within(header).queryByTestId("modal-screen-header-subtitle")
    ).toBeNull();
  });

  it.each([
    ["opened from a tab, it closes with the X", ["home", "list"], "icon-close"],
    [
      "opened from another sheet, it goes back with the chevron",
      ["home", "charts", "list"],
      "icon-chevron-back",
    ],
  ])("%s", (_name, stack, icon) => {
    mockNavigation.getState = () => ({
      routes: stack.map((key) => ({ key })),
    });

    const screen = renderWithAppProviders(
      <FilteredExpenses
        route={{
          key: "list",
          params: {
            expenses: toExpenseNavigationDtos([makeExpense({ id: "e1" })]),
            dayString: "Yesterday",
          },
        }}
      />
    );

    expect(
      within(screen.getByTestId("filtered-expenses-header")).getByTestId(icon)
    ).toBeTruthy();
  });

  it("leaves header and footer to the screen it is shown inside of", () => {
    const screen = renderWithAppProviders(
      <FilteredExpenses
        expensesAsArg={[makeExpense({ id: "e1" })]}
        dayStringAsArg="Mar 2026"
      />
    );

    expect(screen.queryByTestId("filtered-expenses-header")).toBeNull();
    expect(screen.queryByTestId("action-row-stack")).toBeNull();
    expect(mockExpensesOutput).toHaveBeenCalledWith(
      expect.objectContaining({
        isFiltered: true,
        expenses: [expect.objectContaining({ id: "e1" })],
      })
    );
  });

  it("shows add-expense title and date hint on separate lines", () => {
    const earliestDate = "2026-03-05T00:00:00.000Z";
    const expenses = [
      makeExpense({
        id: "earlier",
        date: new Date(earliestDate),
      }),
    ];

    const screen = renderWithAppProviders(
      <FilteredExpenses
        route={{
          params: {
            expenses: toExpenseNavigationDtos(expenses),
            dayString: "Mar 2026",
          },
        }}
      />
    );

    const row = screen.getByTestId("add-expense-here");
    expect(within(row).getByText(i18n.t("addExp"))).toBeTruthy();
    expect(
      within(row).getByText(
        i18n.t("addExpHereHint", {
          date: toShortFormat(DateTime.fromISO(earliestDate)),
        })
      )
    ).toBeTruthy();
  });

  it("adds to the day of the hydrated Expenses, whatever their times", () => {
    const expenses = [
      makeExpense({
        id: "later",
        date: new Date("2026-03-05T16:30:00.000Z"),
      }),
      makeExpense({
        id: "earlier",
        date: new Date("2026-03-05T09:00:00.000Z"),
      }),
    ];

    const screen = renderWithAppProviders(
      <FilteredExpenses
        route={{
          params: {
            expenses: toExpenseNavigationDtos(expenses),
            dayString: "5 Mar 2026",
          },
        }}
      />
    );

    fireEvent.press(screen.getByTestId("add-expense-here"));

    expect(mockNavigation.navigate).toHaveBeenCalledWith("ManageExpense", {
      pickedCat: "undefined",
      dateISO: "2026-03-05T09:00:00.000Z",
    });
  });

  it("offers no day to add to where the Expenses are of several days", () => {
    const expenses = [
      makeExpense({
        id: "later",
        date: new Date("2026-03-20T09:00:00.000Z"),
      }),
      makeExpense({
        id: "earlier",
        date: new Date("2026-03-05T09:00:00.000Z"),
      }),
    ];

    const screen = renderWithAppProviders(
      <FilteredExpenses
        route={{
          params: {
            expenses: toExpenseNavigationDtos(expenses),
            dayString: "Mar 2026",
          },
        }}
      />
    );

    expect(screen.queryByTestId("add-expense-here")).toBeNull();
    expect(screen.queryByText(new RegExp(i18n.t("addExp"), "i"))).toBeNull();
  });
});
