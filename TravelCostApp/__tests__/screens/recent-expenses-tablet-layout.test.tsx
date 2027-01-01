import * as React from "react";
import { Dimensions, StyleSheet } from "react-native";
import { fireEvent, within } from "@testing-library/react-native";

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
    MemoizedExpensesOverview: ({
      view,
      topSpace,
    }: {
      view?: string;
      topSpace?: number;
    }) => {
      const { View } = require("react-native");
      return (
        <View
          testID={`mock-overview-${view}`}
          style={{ paddingTop: topSpace }}
        />
      );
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
import {
  periodRowOffset,
  tripPeriodLayoutTokens,
} from "../../styles/trip-period-layout-tokens";
import { layoutFor } from "../../util/layout";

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

  it.each([
    ["a phone", 390, 844],
    ["a phone on its side", 844, 390],
    ["an iPad", 834, 1194],
  ])("leaves the spacing around the content to its header on %s", (_name, width, height) => {
    const screen = renderRecentExpensesWithLayout(width, height);
    const container = StyleSheet.flatten(
      screen.getByTestId("recent-expenses-page").props.style
    ) as Record<string, unknown>;

    expect(container.paddingTop).toBeUndefined();
    expect(container.paddingHorizontal).toBeUndefined();
    expect(screen.getByTestId("period-trip-title")).toBeTruthy();
  });

  it("moves the period switch beside the title on a phone on its side, where height is short", () => {
    const upright = renderRecentExpensesWithLayout(390, 844);
    expect(
      within(upright.getByTestId("period-header-row")).getByTestId(
        "period-switch"
      )
    ).toBeTruthy();
    upright.unmount();

    const onItsSide = renderRecentExpensesWithLayout(844, 390);
    // no row of its own, but still there
    expect(onItsSide.queryByTestId("period-header-row")).toBeNull();
    expect(onItsSide.getByTestId("period-switch")).toBeTruthy();
  });

  it("centers the page at the width of content on wide layouts", () => {
    const screen = renderRecentExpensesWithLayout(1194, 834);
    const page = StyleSheet.flatten(
      screen.getByTestId("recent-expenses-page").props.style
    ) as Record<string, unknown>;

    expect(page.maxWidth).toBe(960);
    expect(page.alignSelf).toBe("center");
  });

  it("keeps the list at the width of content when it has a desktop window to itself", () => {
    const screen = renderRecentExpensesWithLayout(1512, 945, []);
    const column = StyleSheet.flatten(
      screen.getByTestId("recent-expenses-list-column").props.style
    ) as Record<string, unknown>;

    expect(column.maxWidth).toBe(960);
    // it starts where the page starts, like the other tabs
    expect(column.alignSelf).toBeUndefined();
  });

  it("lets the list fill the room beside the breakdown on desktop", () => {
    const screen = renderRecentExpensesWithLayout(1512, 945);
    const page = StyleSheet.flatten(
      screen.getByTestId("recent-expenses-page").props.style
    ) as Record<string, unknown>;
    const column = StyleSheet.flatten(
      screen.getByTestId("recent-expenses-list-column").props.style
    ) as Record<string, unknown>;

    expect(page).toMatchObject({ flexDirection: "row", maxWidth: 1440 });
    expect(column.flex).toBe(1);
    expect(column.maxWidth).toBeFalsy();
  });

  it("shows the category breakdown next to the list on desktop windows", () => {
    const screen = renderRecentExpensesWithLayout(1512, 945);

    expect(screen.getByTestId("recent-expenses-side-column")).toBeTruthy();
    expect(screen.getByTestId("mock-overview-breakdown")).toBeTruthy();
    // the sidebar has the button there
    expect(screen.queryByTestId("mock-add-expense-button")).toBeNull();
  });

  it("starts the breakdown beside the list on the line of the period switch", () => {
    const screen = renderRecentExpensesWithLayout(1376, 1032);
    const tokens = tripPeriodLayoutTokens(
      layoutFor({ width: 1376, height: 1032 })
    );

    // below the date line and the title, which the list column has alone
    expect(screen.getByTestId("mock-overview-breakdown")).toHaveStyle({
      paddingTop: periodRowOffset(tokens),
    });
    // free room that scrolls away with the breakdown, not a cut-off column
    expect(
      StyleSheet.flatten(
        screen.getByTestId("recent-expenses-side-column").props.style
      ).paddingTop
    ).toBeUndefined();
  });

  it("keeps the breakdown on that line when a larger text size moves the switch down", () => {
    const screen = renderRecentExpensesWithLayout(1376, 1032);

    fireEvent(screen.getByTestId("period-header-row"), "layout", {
      nativeEvent: { layout: { x: 16, y: 97, width: 560, height: 41 } },
    });

    expect(screen.getByTestId("mock-overview-breakdown")).toHaveStyle({
      paddingTop: 97,
    });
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
