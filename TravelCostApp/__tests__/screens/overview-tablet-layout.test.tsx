import * as React from "react";
import { Dimensions } from "react-native";
import { fireEvent, render, within } from "@testing-library/react-native";

jest.mock("@react-navigation/native", () => {
  const actual = jest.requireActual("@react-navigation/native");
  return {
    ...actual,
    useScrollToTop: jest.fn(),
    useFocusEffect: jest.fn(),
  };
});

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => undefined),
  notificationAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: "Light" },
  NotificationFeedbackType: { Success: "Success" },
}));

jest.mock("../../util/vexo-tracking", () => ({
  trackEvent: jest.fn(),
}));

jest.mock("react-native-toast-message/lib/src/Toast", () => ({
  Toast: { show: jest.fn(), hide: jest.fn() },
}));

jest.mock("../../components/UI/ToastComponent", () => ({
  showBanner: jest.fn(),
}));

import OverviewScreen from "../../screens/OverviewScreen";
import LayoutContextProvider from "../../store/layout-context";
import OrientationContextProvider from "../../store/orientation-context";
import { makeExpense } from "../fixtures/expense";
import { AppProviders, renderWithAppProviders } from "../fixtures/app-providers";
import { i18n } from "../../i18n/i18n";
import { PINNED_HEADER_FADE_HEIGHT } from "../../styles/trip-period-layout-tokens";

const monthExpenses = [
  makeExpense({ id: "e1", calcAmount: 75, amount: 75, category: "Food" }),
];

const graphExpensesContext = {
  expenses: monthExpenses,
  getRecentExpenses: () => monthExpenses,
  getMonthlyExpenses: () => ({
    firstDay: new Date("2026-05-01"),
    lastDay: new Date("2026-05-31"),
    monthlyExpenses: monthExpenses,
  }),
};

function renderOverviewWithLayout(
  width: number,
  height: number,
  options: {
    isShowingGraph?: boolean;
    expenses?: Record<string, unknown>;
    periodName?: string;
    navigate?: jest.Mock;
    settings?: object;
    setIsShowingGraph?: jest.Mock;
  } = {}
) {
  jest.spyOn(Dimensions, "get").mockReturnValue({
    width,
    height,
    scale: 2,
    fontScale: 1,
  });

  return renderWithAppProviders(
    <LayoutContextProvider>
      <OrientationContextProvider>
        <OverviewScreen navigation={{ navigate: options.navigate ?? jest.fn() } as any} />
      </OrientationContextProvider>
    </LayoutContextProvider>,
    {
      wrapNavigation: false,
      user: {
        isShowingGraph: options.isShowingGraph ?? false,
        setIsShowingGraph: options.setIsShowingGraph ?? jest.fn(),
        periodName: options.periodName ?? "month",
      },
      settings: { settings: options.settings },
      expenses: options.expenses ?? {
        expenses: monthExpenses,
        getRecentExpenses: () => monthExpenses,
      },
    }
  );
}

describe("Overview layout", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each([
    ["a phone", 390, 844],
    ["an iPad on its side", 1194, 834],
  ])("leads with the period switch and the budget card on %s", (_name, width, height) => {
    const screen = renderOverviewWithLayout(width, height);

    expect(screen.getByTestId("period-switch")).toBeTruthy();
    expect(screen.getByTestId("period-trip-title").props.children).toBe(
      "Japan 2026"
    );
    expect(screen.getByTestId("expenses-summary-pressable")).toBeTruthy();
    expect(screen.queryByTestId("overview-desktop-columns")).toBeNull();
  });

  it("shows where the money went as one bar of shares and a row per category", () => {
    const twoCategories = [
      ...monthExpenses,
      makeExpense({ id: "e2", calcAmount: 25, amount: 25, category: "Hostel" }),
    ];
    const screen = renderOverviewWithLayout(390, 844, {
      expenses: {
        expenses: twoCategories,
        getRecentExpenses: () => twoCategories,
      },
    });

    expect(screen.getByTestId("breakdown-switch")).toBeTruthy();
    expect(screen.getByTestId("breakdown-share-bar")).toBeTruthy();
    // biggest share first, with its part of the whole
    expect(
      screen
        .getAllByTestId("breakdown-row")
        .map((row) => row.props.accessibilityLabel)
    ).toEqual([
      expect.stringMatching(/^Food, .*75.*, 75\s?%$/),
      expect.stringMatching(/^Hostel, .*25.*, 25\s?%$/),
    ]);
    // the trend is the other view
    expect(screen.queryByTestId("period-bar-chart")).toBeNull();
  });

  it("leaves the bar of shares out when everything went to one category", () => {
    const screen = renderOverviewWithLayout(390, 844);

    expect(screen.getAllByTestId("breakdown-row")).toHaveLength(1);
    expect(screen.queryByTestId("breakdown-share-bar")).toBeNull();
  });

  it("splits the same spending by Traveller, country or currency", () => {
    const screen = renderOverviewWithLayout(390, 844);

    fireEvent.press(screen.getByTestId("breakdown-switch-1"));

    expect(screen.getByTestId("expense-travellers")).toBeTruthy();
    expect(screen.queryByTestId("expense-categories")).toBeNull();
    expect(
      screen.getByTestId("breakdown-switch-1").props.accessibilityState
    ).toEqual({ selected: true });
  });

  it("shows the trend as a bar chart in a card, with its periods listed below", () => {
    const screen = renderOverviewWithLayout(1194, 834, {
      isShowingGraph: true,
      expenses: graphExpensesContext,
    });
    const card = within(screen.getByTestId("expense-graph-chart-card"));

    expect(card.getByTestId("period-bar-chart")).toBeTruthy();
    expect(screen.getAllByTestId("period-row").length).toBeGreaterThan(0);
    // one column: the chart scrolls with the list
    expect(screen.queryByTestId("expense-graph-side-chart")).toBeNull();
    expect(screen.queryByTestId("breakdown-switch")).toBeNull();
  });

  it.each([
    ["trend", true, "overview-view-breakdown", false],
    ["breakdown", false, "overview-view-graph", true],
  ])(
    "switches away from the %s with the control in the header",
    (_name, isShowingGraph, otherTab, expected) => {
      const setIsShowingGraph = jest.fn();
      const screen = renderOverviewWithLayout(390, 844, {
        isShowingGraph,
        setIsShowingGraph,
        expenses: graphExpensesContext,
      });
      const shownTab =
        otherTab === "overview-view-graph"
          ? "overview-view-breakdown"
          : "overview-view-graph";

      expect(screen.getByTestId(shownTab).props.accessibilityState).toEqual({
        selected: true,
      });
      // pressing the view that is shown changes nothing
      fireEvent.press(screen.getByTestId(shownTab));
      expect(setIsShowingGraph).not.toHaveBeenCalled();

      fireEvent.press(screen.getByTestId(otherTab));

      expect(setIsShowingGraph).toHaveBeenCalledTimes(1);
      expect(setIsShowingGraph).toHaveBeenCalledWith(expected);
    }
  );

  it.each([
    ["the breakdown", false, "breakdown-header"],
    ["the trend", true, "expense-graph-list-header"],
  ])(
    "starts %s with free room, so the budget card rests clear of the fade under the header",
    (_name, isShowingGraph, testID) => {
      const screen = renderOverviewWithLayout(390, 844, {
        isShowingGraph,
        expenses: graphExpensesContext,
      });
      const start = screen.getByTestId(testID);

      expect(start).toHaveStyle({ paddingTop: PINNED_HEADER_FADE_HEIGHT });
      // the card scrolls with it, as the first thing below the free room
      expect(
        within(start).getByTestId("expenses-summary-pressable")
      ).toBeTruthy();
    }
  );

  it("starts both columns of a desktop window with the same free room", () => {
    const screen = renderOverviewWithLayout(1512, 945, {
      expenses: graphExpensesContext,
    });

    expect(screen.getByTestId("expense-graph-list-header")).toHaveStyle({
      paddingTop: PINNED_HEADER_FADE_HEIGHT,
    });
    expect(screen.getByTestId("breakdown-header")).toHaveStyle({
      paddingTop: PINNED_HEADER_FADE_HEIGHT,
    });
  });

  it("names both views for VoiceOver, since they are icons", () => {
    const screen = renderOverviewWithLayout(390, 844);

    expect(screen.getByLabelText(i18n.t("overviewTrend"))).toBeTruthy();
    expect(screen.getByLabelText(i18n.t("overviewBreakdown"))).toBeTruthy();
  });

  it("shows trend and breakdown side by side on desktop windows, without the switch", () => {
    const screen = renderOverviewWithLayout(1512, 945, {
      expenses: graphExpensesContext,
    });

    expect(screen.getByTestId("overview-desktop-columns").children).toHaveLength(2);
    expect(screen.getByTestId("period-bar-chart")).toBeTruthy();
    expect(screen.getByTestId("breakdown-switch")).toBeTruthy();
    expect(screen.getByTestId("expenses-summary-pressable")).toBeTruthy();
    expect(screen.queryByTestId("overview-view-switch")).toBeNull();
  });
});

describe("Picking a period card on the Overview", () => {
  const now = new Date(2026, 11, 30, 12);
  const on = (id: string, date: Date, calcAmount: number, more = {}) =>
    makeExpense({ id, date, calcAmount, amount: calcAmount, ...more });
  // same number of expenses per month, so a count can't tell them apart
  const december = [on("dec", new Date(2026, 11, 5), 24, { category: "Food" })];
  const august = [on("aug", new Date(2026, 7, 5), 954, { category: "Flights" })];
  const lastYear = [on("old", new Date(2025, 5, 5), 70, { category: "Hostel" })];
  const all = [...december, ...august, ...lastYear];
  const inMonth = (date: Date) =>
    all.filter(
      (e) =>
        (e.date as Date).getMonth() === date.getMonth() &&
        (e.date as Date).getFullYear() === date.getFullYear()
    );
  const inYear = (year: number) =>
    all.filter((e) => (e.date as Date).getFullYear() === year);
  const context = {
    expenses: all,
    getRecentExpenses: (period: string) => (period === "month" ? december : all),
    getMonthlyExpenses: (back: number) => {
      const firstDay = new Date(2026, 11 - back, 1);
      return { firstDay, lastDay: firstDay, monthlyExpenses: inMonth(firstDay) };
    },
    getYearlyExpenses: (back: number) => {
      const firstDay = new Date(2026 - back, 0, 1);
      return {
        firstDay,
        lastDay: firstDay,
        yearlyExpenses: inYear(2026 - back),
      };
    },
    getSpecificMonthExpenses: inMonth,
    getSpecificYearExpenses: (date: Date) => inYear(date.getFullYear()),
  };

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(now);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  /** The row of a period in the list under the chart. */
  const card = (screen: ReturnType<typeof renderOverviewWithLayout>, name: string) => {
    const rows = screen
      .getAllByTestId("period-row")
      .filter((row) => within(row).queryByText(name));
    expect(rows).toHaveLength(1);
    return rows[0];
  };
  const shownPeriod = (screen: ReturnType<typeof renderOverviewWithLayout>) =>
    screen.getByTestId("breakdown-period").props.children;

  it("fills the right side on desktop windows instead of opening the period", () => {
    const navigate = jest.fn();
    const screen = renderOverviewWithLayout(1512, 945, {
      expenses: context,
      navigate,
    });
    const summary = () => within(screen.getByTestId("expenses-summary-pressable"));

    expect(shownPeriod(screen)).toBe("December 2026");
    expect(card(screen, "December 2026")).toBeSelected();
    expect(screen.getByText("Food")).toBeTruthy();

    fireEvent.press(card(screen, "August 2026"));

    expect(navigate).not.toHaveBeenCalled();
    expect(shownPeriod(screen)).toBe("August 2026");
    expect(card(screen, "August 2026")).toBeSelected();
    expect(card(screen, "December 2026")).not.toBeSelected();
    expect(screen.queryByText("Food")).toBeNull();
    expect(summary().getByText(/954/)).toBeTruthy();

    fireEvent.press(screen.getByText("Flights"));

    expect(navigate).toHaveBeenCalledWith("FilteredExpenses", {
      expenses: [expect.objectContaining({ id: "aug" })],
      dayString: "Flights · August 2026 · €954",
    });
  });

  it("shows a changed amount of the picked month", () => {
    const overview = (expenses: Record<string, unknown>) => (
      <AppProviders overrides={{ expenses, wrapNavigation: false }}>
        <LayoutContextProvider>
          <OverviewScreen navigation={{ navigate: jest.fn() } as any} />
        </LayoutContextProvider>
      </AppProviders>
    );
    jest
      .spyOn(Dimensions, "get")
      .mockReturnValue({ width: 1512, height: 945, scale: 2, fontScale: 1 });
    const screen = render(overview(context));
    fireEvent.press(card(screen, "August 2026"));
    expect(screen.getAllByText(/954/).length).toBeGreaterThan(0);

    const edited = [{ ...august[0], calcAmount: 100, amount: 100 }];
    screen.rerender(
      overview({
        ...context,
        expenses: [...december, ...edited, ...lastYear],
        getSpecificMonthExpenses: () => edited,
        getMonthlyExpenses: (back: number) => ({
          ...context.getMonthlyExpenses(back),
          monthlyExpenses: edited,
        }),
      })
    );

    expect(screen.queryByText(/954/)).toBeNull();
  });

  it("goes back to the running month when its card is pressed", () => {
    const screen = renderOverviewWithLayout(1512, 945, { expenses: context });

    fireEvent.press(card(screen, "August 2026"));
    fireEvent.press(card(screen, "December 2026"));

    expect(shownPeriod(screen)).toBe("December 2026");
    expect(screen.getByText("Food")).toBeTruthy();
  });

  it("goes back to the total when the picked year is pressed again", () => {
    const screen = renderOverviewWithLayout(1512, 945, {
      expenses: context,
      periodName: "total",
    });
    expect(shownPeriod(screen)).toBe("Total");

    fireEvent.press(card(screen, "2025"));
    expect(shownPeriod(screen)).toBe("2025");
    expect(screen.queryByText("Food")).toBeNull();

    fireEvent.press(card(screen, "2025"));
    expect(shownPeriod(screen)).toBe("Total");
    expect(screen.getByText("Food")).toBeTruthy();
  });

  it("leaves hidden special expenses out, like the sum on the card", () => {
    const screen = renderOverviewWithLayout(1512, 945, {
      expenses: {
        ...context,
        getSpecificMonthExpenses: () => [
          ...august,
          on("special", new Date(2026, 7, 6), 600, {
            category: "Camera",
            isSpecialExpense: true,
          }),
        ],
      },
      settings: { hideSpecialExpenses: true },
    });

    fireEvent.press(card(screen, "August 2026"));

    expect(screen.getByText("Flights")).toBeTruthy();
    expect(screen.queryByText("Camera")).toBeNull();
  });

  it.each([
    ["phones", 390, 844],
    ["smaller iPads", 1194, 834],
  ])("still opens the period on %s", (_name, width, height) => {
    const navigate = jest.fn();
    const screen = renderOverviewWithLayout(width, height, {
      expenses: context,
      isShowingGraph: true,
      navigate,
    });

    fireEvent.press(card(screen, "August 2026"));

    expect(navigate).toHaveBeenCalledWith("FilteredPieCharts", {
      expenses: [expect.objectContaining({ id: "aug" })],
      dayString: "August · €954",
    });
  });

  it("opens the period from its bar in the chart as well", () => {
    const navigate = jest.fn();
    const screen = renderOverviewWithLayout(390, 844, {
      expenses: context,
      isShowingGraph: true,
      navigate,
    });

    fireEvent.press(screen.getByLabelText(/^August 2026, .*954/));

    expect(navigate).toHaveBeenCalledWith("FilteredPieCharts", {
      expenses: [expect.objectContaining({ id: "aug" })],
      dayString: "August · €954",
    });
  });

  it("lists the Expenses of a period right away on a long press", () => {
    const navigate = jest.fn();
    const screen = renderOverviewWithLayout(390, 844, {
      expenses: context,
      isShowingGraph: true,
      navigate,
    });

    fireEvent(card(screen, "August 2026"), "longPress");

    expect(navigate).toHaveBeenCalledWith("FilteredExpenses", {
      expenses: [expect.objectContaining({ id: "aug" })],
      dayString: "August",
    });
  });
});
