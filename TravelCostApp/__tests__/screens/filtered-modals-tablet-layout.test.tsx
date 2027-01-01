import * as React from "react";
import { Dimensions, StyleSheet } from "react-native";
import { fireEvent, within } from "@testing-library/react-native";

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: jest.fn(), pop: jest.fn(), goBack: jest.fn() }),
}));

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light" },
}));

jest.mock("../../util/vexo-tracking", () => ({
  trackEvent: jest.fn(),
}));

jest.mock(
  "../../components/ExpensesOutput/ExpenseStatistics/ExpenseCategories",
  () => () => null
);

import FilteredExpenses from "../../screens/FilteredExpenses";
import FilteredPieCharts from "../../screens/FilteredPieCharts";
import { i18n } from "../../i18n/i18n";
import LayoutContextProvider from "../../store/layout-context";
import { makeExpense } from "../fixtures/expense";
import { renderWithAppProviders } from "../fixtures/app-providers";
import { toExpenseNavigationDtos } from "../../util/expense-navigation-dto";

function expenseOn(id: string, description: string, calcAmount: number, date: Date) {
  return makeExpense({ id, description, calcAmount, date, startDate: date, endDate: date });
}

// not sorted: the lists must come out newest first
const expenses = [
  expenseOn("e1", "Coffee", 5, new Date(2026, 4, 11, 9, 30)),
  expenseOn("e2", "Lunch", 12, new Date(2026, 4, 12, 13, 0)),
  expenseOn("e3", "Dinner", 20, new Date(2026, 4, 11, 19, 45)),
];

function renderFilteredExpensesAt(
  width: number,
  height: number,
  shown = expenses
) {
  jest.spyOn(Dimensions, "get").mockReturnValue({
    width,
    height,
    scale: 3,
    fontScale: 1,
  });

  return renderWithAppProviders(
    <LayoutContextProvider>
      <FilteredExpenses
        route={{
          params: {
            expenses: toExpenseNavigationDtos(shown),
            dayString: "Today",
          },
        }}
      />
    </LayoutContextProvider>,
    {
      wrapNavigation: false,
      trip: { tripid: "t1", tripName: "Trip", tripCurrency: "EUR" },
      expenses: {
        expenses,
        getDailyExpenses: jest.fn(() => []),
      },
    }
  );
}

describe("Filtered modal tablet layout", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("wraps filtered expense lists in ModalFrame with a centered max width at 600px+", () => {
    const screen = renderFilteredExpensesAt(700, 900);
    const frame = StyleSheet.flatten(
      screen.getByTestId("filtered-expenses-modal-frame").props.style
    ) as Record<string, unknown>;

    expect(frame.maxWidth).toBe(600);
    expect(frame.alignSelf).toBe("center");
  });

  it.each([
    ["an iPad", 834, 1194, true],
    ["a Mac window", 1512, 945, true],
    ["a phone upright", 390, 844, false],
    ["a phone on its side", 844, 390, false],
  ])(
    "shows the header with the way back above the list on %s",
    (_name, width, height, inCard) => {
      const screen = renderFilteredExpensesAt(width, height);

      expect(screen.getByTestId("filtered-expenses-header")).toBeTruthy();
      expect(screen.getByTestId("filtered-expenses-back")).toBeTruthy();
      expect(screen.getByTestId("filtered-expenses-list")).toBeTruthy();
      // one rounded card that scrolls inside on iPad and Mac, edge to edge on a phone
      expect(screen.queryAllByTestId("filtered-expenses-card")).toHaveLength(
        inCard ? 1 : 0
      );
    }
  );

  it("lets the header span the sheet, so the way back sits in its corner where the sheet is wider than the list", () => {
    const screen = renderFilteredExpensesAt(1376, 1032);
    const frame = within(screen.getByTestId("filtered-expenses-modal-frame"));

    expect(frame.queryByTestId("filtered-expenses-header")).toBeNull();
    expect(frame.queryByTestId("filtered-expenses-back")).toBeNull();
    // what the sheet shows keeps its readable width
    expect(frame.getByTestId("filtered-expenses-list")).toBeTruthy();
  });

  it("lets the footer span the sheet and keeps its action as wide as the list", () => {
    // the Expenses of one day: the sheet offers to add another one to it
    const oneDay = expenses.filter((expense) => expense.id !== "e2");
    const screen = renderFilteredExpensesAt(1376, 1032, oneDay);
    const frame = within(screen.getByTestId("filtered-expenses-modal-frame"));
    const footerFrame = screen.getByTestId("filtered-expenses-footer-frame");

    expect(frame.queryByTestId("add-expense-here")).toBeNull();
    expect(within(footerFrame).getByTestId("add-expense-here")).toBeTruthy();
    expect(StyleSheet.flatten(footerFrame.props.style)).toMatchObject({
      maxWidth: 600,
      alignSelf: "center",
    });
  });

  it("uses the full width on a phone", () => {
    const screen = renderFilteredExpensesAt(390, 844);
    const frame = StyleSheet.flatten(
      screen.getByTestId("filtered-expenses-modal-frame").props.style
    ) as Record<string, unknown>;

    expect(frame.width).toBe("100%");
    expect(frame.maxWidth).toBeUndefined();
  });

  it("wraps a long title instead of cutting off its amount", () => {
    const screen = renderFilteredExpensesAt(834, 1194);

    expect(screen.getByText("Today").props.numberOfLines).toBe(2);
  });

  it.each([
    ["an iPad", 834, 1194],
    ["a phone", 390, 844],
  ])("groups the expenses under date dividers, newest first, on %s", (_name, width, height) => {
    const screen = renderFilteredExpensesAt(width, height);

    expect(
      screen
        .getAllByText(/^(Coffee|Lunch|Dinner|Monday 11\.05|Tuesday 12\.05)$/)
        .map((row) => row.props.children)
    ).toEqual(["Tuesday 12.05", "Lunch", "Monday 11.05", "Dinner", "Coffee"]);
    // the day is in the divider, with what was spent on it
    expect(screen.getByLabelText(/^Monday 11\.05, .*25/)).toBeTruthy();
    expect(screen.getByText("19:45")).toBeTruthy();
  });
});

describe("FilteredPieCharts on iPhone, iPad and Mac", () => {
  function renderPieChartsAt(width: number, height: number) {
    jest.spyOn(Dimensions, "get").mockReturnValue({
      width,
      height,
      scale: 2,
      fontScale: 1,
    });
    const navigation = { navigate: jest.fn(), pop: jest.fn(), goBack: jest.fn() };
    const screen = renderWithAppProviders(
      <LayoutContextProvider>
        <FilteredPieCharts
          navigation={navigation as any}
          route={
            {
              params: {
                expenses: toExpenseNavigationDtos(expenses),
                dayString: "May 2026",
              },
            } as any
          }
        />
      </LayoutContextProvider>,
      { wrapNavigation: false }
    );
    return { screen, navigation };
  }

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each([
    ["a 13 inch iPad on its side", 1376, 1032],
    ["an iPad", 834, 1194],
    ["a phone", 390, 844],
  ])("shows the title in the header, which closes the sheet, on %s", (_name, width, height) => {
    const { screen, navigation } = renderPieChartsAt(width, height);

    expect(
      within(screen.getByTestId("filtered-pie-charts-header")).getByText(
        "May 2026"
      )
    ).toBeTruthy();
    expect(screen.getByTestId("filtered-pie-charts-tabs")).toBeTruthy();

    fireEvent.press(screen.getByLabelText(i18n.t("close")));
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });

  it("lets the header span the sheet, so the way out sits in its corner where the sheet is wider than its content", () => {
    const { screen } = renderPieChartsAt(1376, 1032);
    const frame = within(screen.getByTestId("filtered-pie-charts-modal-frame"));

    expect(frame.queryByTestId("filtered-pie-charts-header")).toBeNull();
    expect(frame.queryByTestId("filtered-pie-charts-close")).toBeNull();
    expect(frame.getByTestId("filtered-pie-charts-tabs")).toBeTruthy();
  });

  it("centers the sheet content at a readable width on iPad and Mac only", () => {
    const frameAt = (width: number, height: number) => {
      const { screen } = renderPieChartsAt(width, height);
      const frame = StyleSheet.flatten(
        screen.getByTestId("filtered-pie-charts-modal-frame").props.style
      ) as Record<string, unknown>;
      screen.unmount();
      return frame;
    };

    expect(frameAt(834, 1194)).toMatchObject({
      maxWidth: 600,
      alignSelf: "center",
    });
    expect(frameAt(390, 844).maxWidth).toBeUndefined();
  });
});
