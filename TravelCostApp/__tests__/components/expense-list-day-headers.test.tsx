import * as React from "react";
import {
  Alert,
  AppState,
  FlatList,
  Platform,
  StyleSheet,
} from "react-native";
import Swipeable from "react-native-gesture-handler/Swipeable";
import { act, fireEvent, within } from "@testing-library/react-native";

const mockNavigate = jest.fn();
const mockFocusListeners = new Set<() => void>();
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({
    navigate: mockNavigate,
    popToTop: jest.fn(),
    addListener: (event: string, listener: () => void) => {
      if (event === "focus") mockFocusListeners.add(listener);
      return () => mockFocusListeners.delete(listener);
    },
  }),
}));

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light" },
}));

jest.mock("../../util/vexo-tracking", () => ({
  trackEvent: jest.fn(),
}));

jest.mock("../../util/http", () => ({
  fetchTripName: jest.fn(async () => "Japan 2026"),
  touchAllTravelers: jest.fn(async () => {}),
}));

jest.mock("../../util/user-delete-expense", () => ({
  collectUserDeleteTargets: jest.fn(() => []),
  deleteUserExpenses: jest.fn(async () => {}),
}));

jest.mock("../../components/ExpensesOutput/ExpenseCountryFlag", () => {
  const { View } = require("react-native");
  return function MockExpenseCountryFlag() {
    return <View />;
  };
});

import ExpensesList from "../../components/ExpensesOutput/ExpensesList";
import { deleteUserExpenses } from "../../util/user-delete-expense";
import { MAX_EXPENSES_RENDER } from "../../confAppConstants";
import { i18n } from "../../i18n/i18n";
import { makeExpense } from "../fixtures/expense";
import { renderWithAppProviders } from "../fixtures/app-providers";

function at(month: number, day: number, hour: number, minute = 0): Date {
  return new Date(2026, month - 1, day, hour, minute);
}

function expenseOn(id: string, description: string, date: Date) {
  return makeExpense({ id, description, date, startDate: date, endDate: date });
}

function renderList(
  expenses: ReturnType<typeof makeExpense>[],
  periodName: string,
  props: {
    isSelecting?: boolean;
    onSelectingChange?: (selecting: boolean) => void;
  } = {},
) {
  return renderWithAppProviders(
    <ExpensesList
      expenses={expenses}
      showSumForTravellerName=""
      isFiltered={false}
      refreshControl={undefined}
      refreshing={false}
      {...props}
    />,
    {
      wrapNavigation: false,
      user: { periodName, tripHistory: [] },
    },
  );
}

describe("ExpensesList day headers", () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    jest.useFakeTimers();
    // Friday 27 November 2026, local time (TZ=Europe/Berlin in jest)
    jest.setSystemTime(at(11, 27, 15, 0));
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  const weekExpenses = () => [
    expenseOn("e-lunch", "ramen", at(11, 27, 13, 0)),
    expenseOn("e-dinner", "sushi", at(11, 26, 20, 15)),
    expenseOn("e-taxi", "taxi", at(11, 23, 8, 40)),
  ];

  it("announces weekday and date captions as headers in the week period", () => {
    const screen = renderList(weekExpenses(), "week");

    const headers = screen.getAllByRole("header").map((h) => h.props.children);
    expect(headers).toEqual([
      "Friday 27.11",
      "Thursday 26.11",
      "Monday 23.11",
    ]);
  });

  it("includes the period spend of the day in the header's accessible label", () => {
    const screen = renderList(weekExpenses(), "week");

    const labels = screen
      .getAllByRole("header")
      .map((h) => h.props.accessibilityLabel);
    expect(labels).toEqual([
      "Friday 27.11, €100",
      "Thursday 26.11, €100",
      "Monday 23.11, €100",
    ]);
  });

  it("shows only the time on rows under a day header", () => {
    const screen = renderList(weekExpenses(), "week");

    expect(screen.getByText("20:15")).toBeTruthy();
    expect(screen.queryByText(/Nov/)).toBeNull();
  });

  it("shows no time on a Ranged expense day, which only carries the time it was created at", () => {
    const hotel = makeExpense({
      id: "e-hotel",
      description: "hotel",
      date: at(11, 27, 20, 0),
      startDate: at(11, 26, 20, 0),
      endDate: at(11, 28, 20, 0),
      rangeId: "r1",
    });
    const screen = renderList([hotel, ...weekExpenses()], "week");

    expect(screen.getByText("hotel")).toBeTruthy();
    expect(screen.queryByText("20:00")).toBeNull();
    expect(screen.getByText("13:00")).toBeTruthy();
  });

  it("opens the tapped Expense when headers sit between rows", () => {
    const screen = renderList(weekExpenses(), "week");

    fireEvent.press(screen.getByText("taxi"));

    expect(mockNavigate).toHaveBeenCalledWith("ManageExpense", {
      expenseId: "e-taxi",
    });
  });

  it.each(["week", "day", "month", "year"])(
    "long-press selects the pressed Expense, not a neighbour, in the %s period",
    (periodName) => {
      const screen = renderList(weekExpenses(), periodName);
      expect(screen.getAllByRole("header").length).toBeGreaterThan(0);

      fireEvent(screen.getByText("sushi"), "longPress");

      expect(screen.getAllByTestId("icon-checkmark-circle")).toHaveLength(1);
      expect(screen.getAllByTestId("icon-ellipse-outline")).toHaveLength(2);
    },
  );

  it.each(["week", "day", "month", "year"])(
    "select-all selects every Expense and no header in the %s period",
    (periodName) => {
      const screen = renderList(weekExpenses(), periodName);
      fireEvent(screen.getByText("sushi"), "longPress");

      fireEvent.press(screen.getByTestId("icon-checkbox-outline"));
      act(() => {
        jest.runOnlyPendingTimers();
      });

      expect(screen.getAllByTestId("icon-checkmark-circle")).toHaveLength(3);
      expect(screen.queryAllByTestId("icon-ellipse-outline")).toHaveLength(0);
    },
  );

  it("splits today into time-of-day headers in the day period, rows showing only the time", () => {
    const screen = renderList(
      [
        expenseOn("e-snack", "onigiri", at(11, 27, 14, 30)),
        expenseOn("e-coffee", "coffee", at(11, 27, 9, 5)),
      ],
      "day",
    );

    const headers = screen.getAllByRole("header").map((h) => h.props.children);
    expect(headers).toEqual(["Just now", "This morning"]);
    expect(screen.getByText("09:05")).toBeTruthy();
  });

  it("puts a day header above each day in the month period", () => {
    const screen = renderList(weekExpenses(), "month");

    const headers = screen.getAllByRole("header").map((h) => h.props.children);
    expect(headers).toEqual([
      "Friday 27.11",
      "Thursday 26.11",
      "Monday 23.11",
    ]);
    expect(screen.getByText("20:15")).toBeTruthy();
  });

  it.each(["year", "total"])(
    "puts month headers in the %s period and keeps the short date on rows",
    (periodName) => {
      const screen = renderList(
        [...weekExpenses(), expenseOn("e-flight", "flight", at(10, 30, 7, 0))],
        periodName,
      );

      const headers = screen
        .getAllByRole("header")
        .map((h) => h.props.children);
      expect(headers).toEqual(["November 2026", "October 2026"]);
      expect(screen.queryByText("20:15")).toBeNull();
      expect(screen.getAllByText(/Nov/).length).toBeGreaterThan(0);
    },
  );

  it("moves Just now into its time-of-day group when the app comes back after more than an hour", () => {
    const appStateListeners: ((state: string) => void)[] = [];
    const appStateSpy = jest
      .spyOn(AppState, "addEventListener")
      .mockImplementation((_event, listener) => {
        appStateListeners.push(listener as (state: string) => void);
        return { remove: jest.fn() } as never;
      });
    try {
      const screen = renderList(
        [expenseOn("e-snack", "onigiri", at(11, 27, 14, 30))],
        "day",
      );
      expect(screen.getByRole("header").props.children).toBe("Just now");

      // backgrounded until 16:10, then brought back
      jest.setSystemTime(at(11, 27, 16, 10));
      act(() => {
        appStateListeners.forEach((listener) => listener("background"));
      });
      expect(screen.getByRole("header").props.children).toBe("Just now");
      act(() => {
        appStateListeners.forEach((listener) => listener("active"));
      });

      expect(screen.getByRole("header").props.children).toBe("This afternoon");
    } finally {
      appStateSpy.mockRestore();
    }
  });

  it("refreshes the labels when the screen regains focus", () => {
    const screen = renderList(
      [expenseOn("e-snack", "onigiri", at(11, 27, 14, 30))],
      "day",
    );
    expect(screen.getByRole("header").props.children).toBe("Just now");

    jest.setSystemTime(at(11, 27, 16, 10));
    act(() => {
      mockFocusListeners.forEach((listener) => listener());
    });

    expect(screen.getByRole("header").props.children).toBe("This afternoon");
  });

  it("drops the time line of a Ranged expense day in cheap-render mode", () => {
    const count = MAX_EXPENSES_RENDER + 10;
    // the Ranged expense day alone today, so its row renders first
    const dateOf = (i: number) =>
      i === 0 ? at(11, 27, 20, 0) : at(11, 26, 23, 59 - i);
    const expenses = Array.from({ length: count }, (_, i) =>
      makeExpense({
        id: `e${i}`,
        description: `expense ${i}`,
        date: dateOf(i),
        startDate: dateOf(i),
        endDate: dateOf(i),
        rangeId: i === 0 ? "r1" : undefined,
      }),
    );

    const screen = renderList(expenses, "week");

    expect(screen.getByText("expense 0")).toBeTruthy();
    const rows = screen.getAllByText(/^expense \d+$/).length;
    expect(screen.getAllByTestId("expense-item-date")).toHaveLength(rows - 1);
  });

  it("renders headers in cheap-render mode for a week longer than the render threshold", () => {
    const count = MAX_EXPENSES_RENDER + 10;
    const expenses = Array.from({ length: count }, (_, i) =>
      // newest first: today from 14:59 backwards, one minute apart
      expenseOn(`e${i}`, `expense ${i}`, at(11, 27, 14, 59 - i)),
    );

    const screen = renderList(expenses, "week");

    const headers = screen.getAllByRole("header").map((h) => h.props.children);
    expect(headers[0]).toBe("Friday 27.11");
    expect(screen.getByText("14:59")).toBeTruthy();
    fireEvent.press(screen.getByText("expense 1"));
    expect(mockNavigate).toHaveBeenCalledWith("ManageExpense", {
      expenseId: "e1",
    });
  });

  it("renders month headers and short dates in cheap-render mode for a long year", () => {
    const count = MAX_EXPENSES_RENDER + 10;
    const expenses = Array.from({ length: count }, (_, i) =>
      // newest first: one Expense a day going back from today
      expenseOn(`e${i}`, `expense ${i}`, new Date(2026, 10, 27 - i, 12, 0)),
    );

    const screen = renderList(expenses, "year");

    const headers = screen.getAllByRole("header").map((h) => h.props.children);
    expect(headers[0]).toBe("November 2026");
    expect(screen.queryByText("12:00")).toBeNull();
    fireEvent.press(screen.getByText("expense 1"));
    expect(mockNavigate).toHaveBeenCalledWith("ManageExpense", {
      expenseId: "e1",
    });
  });
});

describe("ExpensesList scrolling and swipe-to-delete with day headers", () => {
  let scrollToOffsetSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(at(11, 27, 15, 0));
    scrollToOffsetSpy = jest
      .spyOn(FlatList.prototype, "scrollToOffset")
      .mockImplementation(() => {});
  });
  afterEach(() => {
    scrollToOffsetSpy.mockRestore();
    jest.useRealTimers();
  });

  const weekExpenses = () => [
    expenseOn("e-lunch", "ramen", at(11, 27, 13, 0)),
    expenseOn("e-dinner", "sushi", at(11, 26, 20, 15)),
    expenseOn("e-taxi", "taxi", at(11, 23, 8, 40)),
  ];
  const list = (screen: ReturnType<typeof renderList>) =>
    screen.UNSAFE_getByType(FlatList);
  const lastScrollOffset = () =>
    scrollToOffsetSpy.mock.calls[scrollToOffsetSpy.mock.calls.length - 1]?.[0]
      ?.offset;

  it("starts at the top, with no bar for selected Expenses", () => {
    const screen = renderList(weekExpenses(), "week");

    expect(list(screen).props.contentOffset).toBeUndefined();
    expect(screen.queryByTestId("expense-selection-bar")).toBeNull();
  });

  it("offers no selection in cheap-render mode", () => {
    const expenses = Array.from({ length: MAX_EXPENSES_RENDER + 10 }, (_, i) =>
      expenseOn(`e${i}`, `expense ${i}`, at(11, 27, 14, 59 - i)),
    );

    const screen = renderList(expenses, "week", { isSelecting: true });

    expect(screen.queryByTestId("expense-selection-bar")).toBeNull();
    expect(screen.queryByTestId("expense-item-select-mark")).toBeNull();
  });

  const scrollTo = (screen: ReturnType<typeof renderList>, y: number) =>
    fireEvent.scroll(list(screen), {
      nativeEvent: { contentOffset: { y } },
    });

  it("keeps the rows free of the way back to the top while the list is read downwards", () => {
    const screen = renderList(weekExpenses(), "week");

    scrollTo(screen, 400);
    scrollTo(screen, 900);

    expect(screen.queryByText(i18n.t("scrollToTop"))).toBeNull();
  });

  it("offers the way back to the top once the list is moved up again, until it is moved down", () => {
    const screen = renderList(weekExpenses(), "week");
    scrollTo(screen, 900);

    scrollTo(screen, 800);
    expect(screen.getByText(i18n.t("scrollToTop"))).toBeTruthy();

    scrollTo(screen, 900);
    expect(screen.queryByText(i18n.t("scrollToTop"))).toBeNull();
  });

  it("scroll to top lands on the first row", () => {
    const screen = renderList(weekExpenses(), "week");
    scrollTo(screen, 900);
    scrollTo(screen, 800);
    scrollToOffsetSpy.mockClear();

    fireEvent.press(screen.getByText(i18n.t("scrollToTop")));

    expect(lastScrollOffset()).toBe(0);
  });

  it("takes the way back to the top away once the list is there", () => {
    const screen = renderList(weekExpenses(), "week");
    scrollTo(screen, 900);
    scrollTo(screen, 800);

    scrollTo(screen, 0);

    expect(screen.queryByText(i18n.t("scrollToTop"))).toBeNull();
  });

  it("shows the bar while the screen selects, and leaves the way out to the screen", () => {
    const onSelectingChange = jest.fn();
    const screen = renderList(weekExpenses(), "week", {
      isSelecting: true,
      onSelectingChange,
    });

    expect(screen.getByTestId("expense-selection-bar")).toBeTruthy();
    expect(screen.getByTestId("expense-selection-count")).toHaveTextContent(
      i18n.t("selectedCount", { count: 0 }),
    );
    expect(screen.getAllByTestId("expense-item-select-mark")).toHaveLength(3);
    // one X on the screen: the one in its header
    expect(screen.queryByLabelText(i18n.t("done"))).toBeNull();
  });

  it("offers the way out in the bar when no screen owns the selection", () => {
    const screen = renderList(weekExpenses(), "week");
    fireEvent(screen.getAllByTestId("expense-list-row-shell")[0], "longPress");

    fireEvent.press(screen.getByLabelText(i18n.t("done")));
    act(() => {
      jest.runOnlyPendingTimers();
    });

    expect(screen.queryByTestId("expense-selection-bar")).toBeNull();
    expect(screen.queryByTestId("expense-item-select-mark")).toBeNull();
  });

  it("floats the bar over the end of the list, so that no row moves", () => {
    const screen = renderList(weekExpenses(), "week", { isSelecting: true });
    const bar = StyleSheet.flatten(
      screen.getByTestId("expense-selection-bar").props.style,
    );
    const footerSpace = StyleSheet.flatten(
      screen.getByTestId("expense-list-footer-space").props.style,
    ).height;

    expect(bar.position).toBe("absolute");
    expect(bar.bottom).toBeGreaterThan(0);
    // the last row can be scrolled out from under the bar
    expect(footerSpace).toBeGreaterThanOrEqual(bar.minHeight + 2 * bar.bottom);
  });

  it("marks select all with a box, not with the double tick of settling", () => {
    const screen = renderList(weekExpenses(), "week", { isSelecting: true });

    const selectAll = screen.getByLabelText(i18n.t("selectAll"));
    expect(within(selectAll).getByTestId("icon-checkbox-outline")).toBeTruthy();

    fireEvent.press(selectAll);
    act(() => {
      jest.runOnlyPendingTimers();
    });

    expect(
      within(screen.getByLabelText(i18n.t("deselectAll"))).getByTestId(
        "icon-checkbox",
      ),
    ).toBeTruthy();
  });

  it("starts the selection with a long press on a row, which is selected", () => {
    const onSelectingChange = jest.fn();
    const screen = renderList(weekExpenses(), "week", { onSelectingChange });

    fireEvent(screen.getAllByTestId("expense-list-row-shell")[0], "longPress");

    expect(onSelectingChange).toHaveBeenLastCalledWith(true);
    expect(screen.getByTestId("expense-selection-count")).toHaveTextContent(
      i18n.t("selectedCount", { count: 1 }),
    );
  });

  it("swipe-to-delete on a row under the second header deletes that Expense", async () => {
    const alertSpy = jest
      .spyOn(Alert, "alert")
      .mockImplementation((_title, _message, buttons) => {
        buttons?.[buttons.length - 1]?.onPress?.();
      });
    const screen = renderList(weekExpenses(), "week");

    const rows = screen.UNSAFE_getAllByType(Swipeable);
    const dinnerRow = rows.find(
      (row) => row.findAllByProps({ id: "e-dinner" }).length > 0,
    );
    const action =
      Platform.OS === "android"
        ? dinnerRow.props.renderLeftActions()
        : dinnerRow.props.renderRightActions();
    await act(async () => {
      action.props.onPress();
    });

    expect(deleteUserExpenses).toHaveBeenCalledTimes(1);
    expect((deleteUserExpenses as jest.Mock).mock.calls[0][0].targets).toEqual([
      expect.objectContaining({ id: "e-dinner" }),
    ]);
    alertSpy.mockRestore();
  });
});
