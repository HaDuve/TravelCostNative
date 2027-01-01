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
  impactAsync: jest.fn(async () => undefined),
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
import type { ExpenseData } from "../../util/expense";
import { renderWithAppProviders } from "../fixtures/app-providers";
import { assertNoNestedVerticalFlatLists } from "../../test-utils/scroll-composition";
import { i18n } from "../../i18n/i18n";
import { formatExpenseWithCurrency } from "../../util/string";

/** Alice paid 100 for herself and Bob: Bob owes her 50. */
const dinnerWithBob = (overrides: Partial<ExpenseData> = {}) =>
  makeExpense({
    whoPaid: "Alice",
    amount: 100,
    calcAmount: 100,
    currency: "EUR",
    splitList: [
      { userName: "Alice", amount: 50 },
      { userName: "Bob", amount: 50 },
    ],
    ...overrides,
  });

/** The screen as Alice sees it in an unsettled Trip. */
function renderBalances(expenses: ExpenseData[] = [dinnerWithBob()]) {
  const navigation = { navigate: jest.fn(), pop: jest.fn() };
  const screen = renderWithAppProviders(
    <SplitSummaryScreen navigation={navigation} />,
    {
      trip: {
        tripid: "t1",
        tripCurrency: "EUR",
        isPaid: "notPaid",
        isPaidTimestamp: 0,
        fetchAndSettleCurrentTrip: jest.fn(async () => undefined),
      },
      user: { userName: "Alice", freshlyCreated: false },
      expenses: { expenses },
    }
  );
  return { screen, navigation };
}

describe("Split Summary screen", () => {
  afterEach(() => {
    // a failed test must not leave its mocked Balances to the next one
    jest.restoreAllMocks();
  });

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
          fetchAndSettleCurrentTrip: jest.fn(async () => undefined),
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
      expect(
        within(screen.getByTestId("split-summary-header")).getByText(
          i18n.t("balancesTab")
        )
      ).toBeTruthy();
      expect(screen.getByText("Settle splits")).toBeTruthy();
      expect(
        screen.getByText(/paid back/i, { exact: false })
      ).toBeTruthy();
      expect(screen.getByText("Bob")).toBeTruthy();
      expect(screen.getByText("Alice")).toBeTruthy();
    });
    // the Active trip is named above the title
    expect(
      within(screen.getByTestId("split-summary-header")).getByText("Japan 2026")
    ).toBeTruthy();
  });

  it("leads with what the signed-in Traveller gets back and owes", async () => {
    const { screen } = renderBalances();

    const totals = within(await screen.findByTestId("split-summary-totals"));
    expect(totals.getByText(i18n.t("yourMoneyBack"))).toBeTruthy();
    expect(totals.getByText(i18n.t("youStillOwe"))).toBeTruthy();
    expect(totals.getByTestId("split-summary-total-back").props.children).toBe(
      formatExpenseWithCurrency(50, "EUR")
    );
    expect(totals.getByTestId("split-summary-total-owe").props.children).toBe(
      formatExpenseWithCurrency(0, "EUR")
    );
  });

  it("opens the Expenses behind a Balance from its row", async () => {
    const { screen, navigation } = renderBalances([
      dinnerWithBob({
        id: "dinner",
        splitList: [
          { userName: "Alice", amount: 50, whoPaid: "Alice" },
          { userName: "Bob", amount: 50, whoPaid: "Alice" },
        ],
      }),
    ]);
    const row = await screen.findByTestId("split-balance-row-Bob-Alice");
    const spoken = `Bob ${i18n.t("owes")} Alice ${formatExpenseWithCurrency(
      50,
      "EUR"
    )}`;
    expect(row.props.accessibilityLabel).toBe(spoken);

    fireEvent.press(row);

    expect(navigation.navigate).toHaveBeenCalledWith("FilteredExpenses", {
      expenses: [expect.objectContaining({ id: "dinner" })],
      dayString: spoken,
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
          fetchAndSettleCurrentTrip: jest.fn(async () => undefined),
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
      const viewSwitch = within(screen.getByTestId("split-summary-view"));
      expect(viewSwitch.getByText(i18n.t("balancesViewAll"))).toBeTruthy();
      expect(
        viewSwitch.getByText(i18n.t("balancesViewSimplified"))
      ).toBeTruthy();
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

  it("switches between every Balance and the simplified ones, and back", async () => {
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
          fetchAndSettleCurrentTrip: jest.fn(async () => undefined),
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
    const selected = (testID: string) =>
      screen.getByTestId(testID).props.accessibilityState.selected;

    // every Balance first: Bob owes Alice 50 and Alice owes Bob 30
    expect(selected("split-summary-view-all")).toBe(true);
    expect(selected("split-summary-simplify")).toBe(false);
    expect(screen.getAllByTestId(/^split-balance-row-/)).toHaveLength(2);

    fireEvent.press(screen.getByTestId("split-summary-simplify"));

    // simplified, only the difference is left: Bob owes Alice 20
    await waitFor(() => {
      expect(selected("split-summary-simplify")).toBe(true);
      expect(screen.getAllByTestId(/^split-balance-row-/)).toHaveLength(1);
    });
    expect(
      within(screen.getByTestId("split-balance-row-Bob-Alice")).getByText(/20/)
    ).toBeTruthy();
    // settling stays in reach in both views
    expect(screen.getByTestId("split-summary-settle")).toBeTruthy();

    fireEvent.press(screen.getByTestId("split-summary-view-all"));

    await waitFor(() => {
      expect(selected("split-summary-view-all")).toBe(true);
      expect(screen.getAllByTestId(/^split-balance-row-/)).toHaveLength(2);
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
          fetchAndSettleCurrentTrip: jest.fn(async () => undefined),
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
      expect(screen.getByTestId("split-summary-settled")).toBeTruthy();
    });

    // nothing is open: no totals, no switch, nothing to settle
    expect(screen.getByText(i18n.t("budgetSettledTitle"))).toBeTruthy();
    expect(screen.queryByTestId("split-summary-settle")).toBeNull();
    expect(screen.queryByTestId("split-summary-totals")).toBeNull();
    expect(screen.queryByTestId("split-summary-view")).toBeNull();
  });

  it("says that there are no open Balances in a Trip that nobody owes anything in", async () => {
    const { screen } = renderBalances([]);

    expect(
      within(await screen.findByTestId("split-summary-empty")).getByText(
        i18n.t("noOpenSplits")
      )
    ).toBeTruthy();
    expect(screen.queryByTestId("split-summary-settle")).toBeNull();
    expect(screen.queryByTestId("split-summary-footer")).toBeNull();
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
          fetchAndSettleCurrentTrip: jest.fn(async () => undefined),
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
          fetchAndSettleCurrentTrip: jest.fn(async () => undefined),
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
      expect(screen.getByTestId("split-balance-row-Bob-Alice")).toBeTruthy();
    });

    const lists = screen.UNSAFE_getAllByType(FlatList);
    expect(lists).toHaveLength(1);
    expect(lists[0].props.testID).toBe("split-summary-balance-list");
    expect(StyleSheet.flatten(lists[0].props.style).flex).toBe(1);
    assertNoNestedVerticalFlatLists(screen.root);
    // the action sits below the list, not over it
    const footer = screen.getByTestId("split-summary-footer");
    expect(within(footer).getByTestId("split-summary-settle")).toBeTruthy();
    expect(
      (StyleSheet.flatten(footer.props.style) as Record<string, unknown>)
        .position
    ).toBeUndefined();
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
          fetchAndSettleCurrentTrip: jest.fn(async () => undefined),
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
          fetchAndSettleCurrentTrip: jest.fn(async () => undefined),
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
