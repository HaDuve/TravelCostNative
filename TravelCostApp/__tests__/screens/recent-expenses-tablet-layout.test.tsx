import * as React from "react";
import { Dimensions, StyleSheet } from "react-native";

jest.mock("@react-navigation/native", () => {
  const actual = jest.requireActual("@react-navigation/native");
  return { ...actual, useScrollToTop: jest.fn(), useFocusEffect: jest.fn() };
});

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light" },
}));

jest.mock("react-native-dropdown-picker", () => {
  const React = require("react");
  const { View } = require("react-native");
  return function MockDropDownPicker(props: {
    containerStyle?: object;
    style?: object;
  }) {
    return (
      <View
        testID="mock-dropdown-picker"
        style={[props.containerStyle, props.style]}
      />
    );
  };
});

jest.mock("../../util/vexo-tracking", () => ({
  trackEvent: jest.fn(),
  identifyUser: jest.fn(async () => {}),
  initializeVexo: jest.fn(async () => true),
  VexoUserContext: {},
}));

jest.mock("react-native-toast-message/lib/src/Toast", () => ({
  show: jest.fn(),
  hide: jest.fn(),
}));

jest.mock("react-native-toast-message", () => ({
  show: jest.fn(),
  hide: jest.fn(),
}));

jest.mock("../../components/UI/ToastComponent", () => ({
  showBanner: jest.fn(),
}));

jest.mock("../../util/currencyExchange", () => ({
  getRate: jest.fn(async () => 1),
}));

jest.mock("../../components/ExpensesOutput/ExpensesOverview", () => {
  const React = require("react");
  return {
    MemoizedExpensesOverview: ({ view }: { view?: string }) => {
      const { View } = require("react-native");
      return <View testID={`mock-overview-${view}`} />;
    },
  };
});
jest.mock("../../components/ExpensesOutput/ExpensesOutput", () => ({
  MemoizedExpensesOutput: () => null,
}));
jest.mock("../../components/ManageExpense/AddExpenseButton", () => () => {
  const React = require("react");
  const { View } = require("react-native");
  return <View testID="mock-add-expense-button" />;
});
jest.mock("../../components/UI/MiniSyncIndicator", () => () => null);
jest.mock("../../components/ExpensesOutput/RecentExpensesUtil", () => ({
  fetchAndSetExpenses: jest.fn(async () => {}),
}));
jest.mock("../../util/http", () => ({
  fetchTravelerIsTouched: jest.fn(async () => true),
}));
jest.mock("../../util/refreshWithToast", () => ({
  refreshWithToast: jest.fn(async () => {}),
}));

import RecentExpenses from "../../screens/RecentExpenses";
import LayoutContextProvider from "../../store/layout-context";
import OrientationContextProvider from "../../store/orientation-context";
import { makeExpense } from "../fixtures/expense";
import { renderWithAppProviders } from "../fixtures/app-providers";

const monthExpenses = [
  makeExpense({ id: "e1", calcAmount: 75, amount: 75 }),
];

function renderRecentExpensesWithLayout(
  width: number,
  height: number,
  expenses = monthExpenses
) {
  jest.spyOn(Dimensions, "get").mockReturnValue({
    width,
    height,
    scale: 3,
    fontScale: 1,
  });

  return renderWithAppProviders(
    <LayoutContextProvider>
      <OrientationContextProvider>
        <RecentExpenses navigation={{ navigate: jest.fn() } as any} />
      </OrientationContextProvider>
    </LayoutContextProvider>,
    {
      wrapNavigation: false,
      expenses: {
        expenses,
        getRecentExpenses: () => expenses,
      },
      user: {
        periodName: "month",
      },
    }
  );
}

describe("RecentExpenses tablet layout adapter", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("does not apply tablet padding on phone portrait widths", () => {
    const screen = renderRecentExpensesWithLayout(390, 844);
    const container = StyleSheet.flatten(
      screen.getByTestId("recent-expenses-screen").props.style
    ) as Record<string, unknown>;

    expect(container.paddingTop).toBeUndefined();
  });

  it("applies tablet padding when the layout profile is no longer narrow", () => {
    const portrait = StyleSheet.flatten(
      renderRecentExpensesWithLayout(390, 844).getByTestId("recent-expenses-screen")
        .props.style
    ) as Record<string, unknown>;
    const landscape = StyleSheet.flatten(
      renderRecentExpensesWithLayout(844, 390).getByTestId("recent-expenses-screen")
        .props.style
    ) as Record<string, unknown>;

    expect(portrait.paddingTop).toBeUndefined();
    expect(landscape.paddingTop).toBeGreaterThan(0);
  });

  it("wraps ledger content in a 960px ContentFrame on wide layouts", () => {
    const screen = renderRecentExpensesWithLayout(1194, 834);
    const frame = StyleSheet.flatten(
      screen.getByTestId("recent-expenses-content-frame").props.style
    ) as Record<string, unknown>;

    expect(frame.maxWidth).toBe(960);
    expect(frame.alignSelf).toBe("center");
  });

  it("shows the category breakdown next to the list on desktop windows", () => {
    const screen = renderRecentExpensesWithLayout(1512, 945);

    expect(screen.getByTestId("recent-expenses-side-column")).toBeTruthy();
    expect(screen.getByTestId("mock-overview-breakdown")).toBeTruthy();
    // the sidebar has the button there
    expect(screen.queryByTestId("mock-add-expense-button")).toBeNull();
  });

  it("drops the breakdown on desktop when the period has no expenses", () => {
    const screen = renderRecentExpensesWithLayout(1512, 945, []);

    expect(screen.queryByTestId("recent-expenses-side-column")).toBeNull();
  });

  it("keeps one column and the add button on an 11 inch iPad", () => {
    const screen = renderRecentExpensesWithLayout(1194, 834);

    expect(screen.queryByTestId("recent-expenses-side-column")).toBeNull();
    expect(screen.getByTestId("mock-add-expense-button")).toBeTruthy();
  });
});
