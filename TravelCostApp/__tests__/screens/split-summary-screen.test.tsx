import * as React from "react";
import { FlatList, StyleSheet } from "react-native";
import { fireEvent, waitFor, within } from "@testing-library/react-native";

jest.mock("@react-navigation/native", () => {
  const actual = jest.requireActual("@react-navigation/native");
  return {
    ...actual,
    useFocusEffect: jest.fn(),
  };
});

jest.mock("../../util/vexo-tracking", () => ({
  trackEvent: jest.fn(),
}));

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light" },
}));

jest.mock("react-native-toast-message", () => ({
  show: jest.fn(),
  hide: jest.fn(),
  default: { show: jest.fn(), hide: jest.fn() },
}));

import SplitSummaryScreen from "../../screens/SplitSummaryScreen";
import * as splitUtil from "../../util/split";
import { makeExpense } from "../fixtures/expense";
import { renderWithAppProviders } from "../fixtures/app-providers";
import { assertNoNestedVerticalFlatLists } from "../../test-utils/scroll-composition";

describe("Split Summary screen", () => {
  it("lists an open Balance from fixture expenses via rollupOpenBalances", async () => {
    const navigation = { navigate: jest.fn(), pop: jest.fn() };
    const screen = renderWithAppProviders(
      <SplitSummaryScreen navigation={navigation as any} />,
      {
        trip: {
          tripid: "t1",
          tripCurrency: "EUR",
          isPaid: "notPaid",
          isPaidTimestamp: 0,
          fetchAndSettleCurrentTrip: jest.fn(async () => {}),
        },
        user: { userName: "Alice", freshlyCreated: false },
        expenses: {
          expenses: [
            makeExpense({
              whoPaid: "Alice",
              amount: 100,
              calcAmount: 100,
              currency: "EUR",
              splitList: [
                { userName: "Alice", amount: 50 },
                { userName: "Bob", amount: 50 },
              ],
            }),
          ],
        },
      }
    );

    await waitFor(() => {
      expect(screen.getByText("Split Summary")).toBeTruthy();
      expect(screen.getByText("Settle splits")).toBeTruthy();
      expect(
        screen.getByText(/paid back/i, { exact: false })
      ).toBeTruthy();
      expect(screen.getByText("Bob")).toBeTruthy();
      expect(screen.getByText("Alice")).toBeTruthy();
    });
  });

  it("shows Balance simplification and Settlement helpers when balances can be simplified", async () => {
    const openBalances = [
      { userName: "Bob", whoPaid: "Alice", amount: 50 },
      { userName: "Alice", whoPaid: "Bob", amount: 30 },
    ];
    const calcSpy = jest
      .spyOn(splitUtil, "rollupOpenBalances")
      .mockReturnValue(openBalances as any);

    const navigation = { navigate: jest.fn(), pop: jest.fn() };
    const screen = renderWithAppProviders(
      <SplitSummaryScreen navigation={navigation as any} />,
      {
        trip: {
          tripid: "t1",
          tripCurrency: "EUR",
          isPaid: "notPaid",
          isPaidTimestamp: 0,
          fetchAndSettleCurrentTrip: jest.fn(async () => {}),
        },
        user: { userName: "Alice", freshlyCreated: false },
        expenses: {
          expenses: [
            makeExpense({
              whoPaid: "Alice",
              amount: 100,
              calcAmount: 100,
              currency: "EUR",
              splitList: [
                { userName: "Alice", amount: 50 },
                { userName: "Bob", amount: 50 },
              ],
            }),
          ],
        },
      }
    );

    await waitFor(() => {
      expect(screen.getByText("Simplify splits")).toBeTruthy();
      expect(
        screen.getByText(/no money has moved/i, { exact: false })
      ).toBeTruthy();
      expect(screen.getByText("Settle splits")).toBeTruthy();
      expect(
        screen.getByText(/paid back/i, { exact: false })
      ).toBeTruthy();
    });

    calcSpy.mockRestore();
  });

  it("shows simplify and settle rows before simplification, then back after simplify", async () => {
    const openBalances = [
      { userName: "Bob", whoPaid: "Alice", amount: 50 },
      { userName: "Alice", whoPaid: "Bob", amount: 30 },
    ];
    const calcSpy = jest
      .spyOn(splitUtil, "rollupOpenBalances")
      .mockReturnValue(openBalances as any);

    const navigation = { navigate: jest.fn(), pop: jest.fn() };
    const screen = renderWithAppProviders(
      <SplitSummaryScreen navigation={navigation as any} />,
      {
        trip: {
          tripid: "t1",
          tripCurrency: "EUR",
          isPaid: "notPaid",
          isPaidTimestamp: 0,
          fetchAndSettleCurrentTrip: jest.fn(async () => {}),
        },
        user: { userName: "Alice", freshlyCreated: false },
        expenses: {
          expenses: [
            makeExpense({
              whoPaid: "Alice",
              amount: 100,
              calcAmount: 100,
              currency: "EUR",
              splitList: [
                { userName: "Alice", amount: 50 },
                { userName: "Bob", amount: 50 },
              ],
            }),
          ],
        },
        orientation: { isPortrait: true, isLandscape: false, isTablet: false },
      }
    );

    await waitFor(() => {
      expect(screen.getByTestId("split-summary-simplify")).toBeTruthy();
      expect(screen.getByTestId("split-summary-settle")).toBeTruthy();
    });

    expect(screen.queryByTestId("split-summary-back")).toBeNull();

    fireEvent.press(screen.getByTestId("split-summary-simplify"));

    await waitFor(() => {
      expect(screen.getByTestId("split-summary-back")).toBeTruthy();
      expect(screen.queryByTestId("split-summary-simplify")).toBeNull();
    });

    calcSpy.mockRestore();
  });

  it("hides settle when the budget is already settled", async () => {
    const navigation = { navigate: jest.fn(), pop: jest.fn() };
    const screen = renderWithAppProviders(
      <SplitSummaryScreen navigation={navigation as any} />,
      {
        trip: {
          tripid: "t1",
          tripCurrency: "EUR",
          isPaid: "paid",
          isPaidTimestamp: Date.now(),
          fetchAndSettleCurrentTrip: jest.fn(async () => {}),
        },
        user: { userName: "Alice", freshlyCreated: false },
        expenses: {
          expenses: [
            makeExpense({
              whoPaid: "Alice",
              amount: 100,
              calcAmount: 100,
              currency: "EUR",
              splitList: [
                { userName: "Alice", amount: 50 },
                { userName: "Bob", amount: 50 },
              ],
            }),
          ],
        },
      }
    );

    await waitFor(() => {
      expect(screen.getByText("Split Summary")).toBeTruthy();
    });

    expect(screen.queryByTestId("split-summary-settle")).toBeNull();
  });

  it("shows open Balance row text inside portrait StaticList rows", async () => {
    const navigation = { navigate: jest.fn(), pop: jest.fn() };
    const screen = renderWithAppProviders(
      <SplitSummaryScreen navigation={navigation as any} />,
      {
        trip: {
          tripid: "t1",
          tripCurrency: "EUR",
          isPaid: "notPaid",
          isPaidTimestamp: 0,
          fetchAndSettleCurrentTrip: jest.fn(async () => {}),
        },
        user: { userName: "Alice", freshlyCreated: false },
        expenses: {
          expenses: [
            makeExpense({
              whoPaid: "Alice",
              amount: 100,
              calcAmount: 100,
              currency: "EUR",
              splitList: [
                { userName: "Alice", amount: 50 },
                { userName: "Bob", amount: 50 },
              ],
            }),
          ],
        },
        orientation: { isPortrait: true, isLandscape: false, isTablet: false },
      }
    );

    await waitFor(() => {
      const row = screen.getByTestId("split-balance-row-Bob-Alice");
      expect(row).toBeTruthy();
      expect(within(row).getByText(/owes/i)).toBeTruthy();
      expect(within(row).getByText(/50/)).toBeTruthy();
    });

    const rowStyle = StyleSheet.flatten(
      screen.getByTestId("split-balance-row-Bob-Alice").props.style
    ) as Record<string, unknown>;
    expect(rowStyle.flex).not.toBe(1);
  });

  it("scrolls the Balance list in portrait so the actions never cover a row", async () => {
    const navigation = { navigate: jest.fn(), pop: jest.fn() };
    const screen = renderWithAppProviders(
      <SplitSummaryScreen navigation={navigation as any} />,
      {
        trip: {
          tripid: "t1",
          tripCurrency: "EUR",
          isPaid: "notPaid",
          isPaidTimestamp: 0,
          fetchAndSettleCurrentTrip: jest.fn(async () => {}),
        },
        user: { userName: "Alice", freshlyCreated: false },
        expenses: {
          expenses: [
            makeExpense({
              whoPaid: "Alice",
              amount: 100,
              calcAmount: 100,
              currency: "EUR",
              splitList: [
                { userName: "Alice", amount: 50 },
                { userName: "Bob", amount: 50 },
              ],
            }),
          ],
        },
        orientation: { isPortrait: true, isLandscape: false, isTablet: false },
      }
    );

    await waitFor(() => {
      expect(screen.getByText("Split Summary")).toBeTruthy();
    });

    const lists = screen.UNSAFE_getAllByType(FlatList);
    expect(lists).toHaveLength(1);
    expect(lists[0].props.testID).toBe("split-summary-balance-list");
    expect(StyleSheet.flatten(lists[0].props.style).flex).toBe(1);
    assertNoNestedVerticalFlatLists(screen.root);
  });

  it("does not nest vertical FlatList inside ScrollView in portrait", async () => {
    const navigation = { navigate: jest.fn(), pop: jest.fn() };
    const screen = renderWithAppProviders(
      <SplitSummaryScreen navigation={navigation as any} />,
      {
        trip: {
          tripid: "t1",
          tripCurrency: "EUR",
          isPaid: "notPaid",
          isPaidTimestamp: 0,
          fetchAndSettleCurrentTrip: jest.fn(async () => {}),
        },
        user: { userName: "Alice", freshlyCreated: false },
        expenses: {
          expenses: [
            makeExpense({
              whoPaid: "Alice",
              amount: 100,
              calcAmount: 100,
              currency: "EUR",
              splitList: [
                { userName: "Alice", amount: 50 },
                { userName: "Bob", amount: 50 },
              ],
            }),
          ],
        },
        orientation: { isPortrait: true, isLandscape: false, isTablet: false },
      }
    );

    await waitFor(() => {
      expect(screen.getByText("Bob")).toBeTruthy();
    });

    assertNoNestedVerticalFlatLists(screen.root);
  });

  it("does not nest vertical FlatList inside ScrollView in landscape", async () => {
    const navigation = { navigate: jest.fn(), pop: jest.fn() };
    const screen = renderWithAppProviders(
      <SplitSummaryScreen navigation={navigation as any} />,
      {
        trip: {
          tripid: "t1",
          tripCurrency: "EUR",
          isPaid: "notPaid",
          isPaidTimestamp: 0,
          fetchAndSettleCurrentTrip: jest.fn(async () => {}),
        },
        user: { userName: "Alice", freshlyCreated: false },
        expenses: {
          expenses: [
            makeExpense({
              whoPaid: "Alice",
              amount: 100,
              calcAmount: 100,
              currency: "EUR",
              splitList: [
                { userName: "Alice", amount: 50 },
                { userName: "Bob", amount: 50 },
              ],
            }),
          ],
        },
        orientation: { isPortrait: false, isLandscape: true, isTablet: false },
      }
    );

    await waitFor(() => {
      expect(screen.getByText("Bob")).toBeTruthy();
    });

    assertNoNestedVerticalFlatLists(screen.root);
  });
});
