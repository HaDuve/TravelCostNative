import * as React from "react";
import { Dimensions, StyleSheet } from "react-native";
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
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light" },
}));

jest.mock("react-native-dropdown-picker", () => {
  const React = require("react");
  const { View } = require("react-native");
  return function MockDropDownPicker(props: { containerStyle?: object }) {
    return <View testID="mock-dropdown-picker" style={props.containerStyle} />;
  };
});

jest.mock("../../util/vexo-tracking", () => ({
  trackEvent: jest.fn(),
}));

jest.mock("react-native-toast-message/lib/src/Toast", () => ({
  Toast: { show: jest.fn(), hide: jest.fn() },
}));

jest.mock("../../components/UI/ToastComponent", () => ({
  showBanner: jest.fn(),
}));

jest.mock("../../components/charts/WebViewChart", () => {
  const React = require("react");
  const { View } = require("react-native");
  return function MockWebViewChart(props: { width?: number; height?: number }) {
    return (
      <View
        testID="mock-webview-chart"
        style={{ width: props.width, height: props.height }}
      />
    );
  };
});

import OverviewScreen from "../../screens/OverviewScreen";
import LayoutContextProvider from "../../store/layout-context";
import OrientationContextProvider from "../../store/orientation-context";
import { makeExpense } from "../fixtures/expense";
import { AppProviders, renderWithAppProviders } from "../fixtures/app-providers";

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
        setIsShowingGraph: jest.fn(),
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

describe("Overview tablet layout", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("keeps summary in the period chrome on phone widths", () => {
    const screen = renderOverviewWithLayout(390, 844);

    expect(screen.getByTestId("mock-dropdown-picker")).toBeTruthy();
    expect(screen.getByTestId("expenses-summary-pressable")).toBeTruthy();
    expect(screen.queryByTestId("overview-body-grid")).toBeNull();
  });

  it("keeps summary in the period chrome on wide layouts", () => {
    const screen = renderOverviewWithLayout(1194, 834);

    expect(screen.getByTestId("expenses-summary-pressable")).toBeTruthy();
    expect(screen.queryByTestId("overview-body-grid")).toBeNull();
  });

  it("caps pie charts through ChartController on wide layouts", () => {
    const screen = renderOverviewWithLayout(1194, 834);
    const chart = screen.getByTestId("mock-webview-chart");
    const chartStyle = StyleSheet.flatten(chart.props.style) as Record<
      string,
      unknown
    >;

    expect(chartStyle.width).toBeLessThanOrEqual(400);
    expect(chartStyle.height).toBeLessThanOrEqual(400);
  });

  it("caps bar charts at 880px on wide layouts", () => {
    const screen = renderOverviewWithLayout(1194, 834, {
      isShowingGraph: true,
      expenses: graphExpensesContext,
    });

    const chart = screen.getByTestId("mock-webview-chart");
    const chartStyle = StyleSheet.flatten(chart.props.style) as Record<
      string,
      unknown
    >;

    expect(chartStyle.width).toBeLessThanOrEqual(880);
  });

  it("stacks the graph list below the chart inside ContentFrame on wide layouts", () => {
    const screen = renderOverviewWithLayout(1194, 834, {
      isShowingGraph: true,
      expenses: graphExpensesContext,
    });

    expect(screen.queryByTestId("expense-graph-side-chart")).toBeNull();
  });

  it("uses a smaller graph toggle on wide layouts", () => {
    const screen = renderOverviewWithLayout(1194, 834);
    const fabStyle = StyleSheet.flatten(
      screen.getByTestId("overview-graph-toggle").props.style
    ) as Record<string, unknown>;

    expect(fabStyle.marginLeft).toBeDefined();
  });

  it("shows graph and breakdown side by side on desktop windows", () => {
    const screen = renderOverviewWithLayout(1512, 945, {
      expenses: graphExpensesContext,
    });

    expect(screen.getByTestId("overview-desktop-columns").children).toHaveLength(2);
    expect(screen.getAllByTestId("mock-webview-chart")).toHaveLength(2);
    expect(screen.queryByTestId("overview-graph-toggle")).toBeNull();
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

  const card = (screen: ReturnType<typeof renderOverviewWithLayout>, name: string) =>
    screen.getByRole("button", { name: new RegExp(`^${name}`) });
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
      dayString: "Flights August 2026 - €954",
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
      dayString: "August - €954",
    });
  });
});
