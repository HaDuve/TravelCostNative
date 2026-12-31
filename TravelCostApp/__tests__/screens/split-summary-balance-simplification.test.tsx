import * as React from "react";
import { fireEvent, waitFor } from "@testing-library/react-native";

jest.mock("@react-navigation/native", () => {
  const actual = jest.requireActual("@react-navigation/native");
  return { ...actual, useFocusEffect: jest.fn() };
});
jest.mock("../../util/vexo-tracking", () => ({ trackEvent: jest.fn() }));
jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: "Light" },
}));
jest.mock("react-native-toast-message", () => ({
  __esModule: true,
  default: { show: jest.fn(), hide: jest.fn() },
}));

import SplitSummaryScreen from "../../screens/SplitSummaryScreen";
import { renderWithAppProviders } from "../fixtures/app-providers";
import {
  addExpense,
  buildExpense,
  equalSplit,
  makeTrip,
  resetHarnessIds,
  type SplitSummaryTrip,
} from "../fixtures/split-summary";

beforeEach(() => resetHarnessIds());

describe("Split Summary screen: Balance simplification off / on", () => {
  function makeChain() {
    const trip = makeTrip(["Alice", "Bob", "Carol"]);
    // Carol paid 20 shared by Bob+Carol: Bob owes Carol 10.
    addExpense(
      trip,
      buildExpense(trip, {
        amount: 20,
        whoPaid: "Carol",
        splitList: equalSplit(20, ["Bob", "Carol"]),
      })
    );

    // Bob paid 20 shared by Alice+Bob: Alice owes Bob 10.
    addExpense(
      trip,
      buildExpense(trip, {
        amount: 20,
        whoPaid: "Bob",
        splitList: equalSplit(20, ["Alice", "Bob"]),
      })
    );

    return trip;
  }

  function renderSummary(trip: SplitSummaryTrip) {
    const navigation = { navigate: jest.fn(), pop: jest.fn() };
    return renderWithAppProviders(
      <SplitSummaryScreen navigation={navigation} />,
      {
        trip: {
          tripid: "t1",
          tripCurrency: trip.tripCurrency,
          isPaid: "notPaid",
          isPaidTimestamp: trip.isPaidTimestamp,
          fetchAndSettleCurrentTrip: jest.fn(async () => undefined),
        },
        user: { userName: "Alice", freshlyCreated: false },
        expenses: { expenses: trip.expenses },
        orientation: { isPortrait: true, isLandscape: false, isTablet: false },
      }
    );
  }

  it.each([false, true])("simplifies the chain (reversed Expenses: %s)", async (reverse) => {
    const trip = makeChain();
    if (reverse) trip.expenses.reverse();
    const screen = renderSummary(trip);

    // Off: every Balance listed.
    await waitFor(() => {
      expect(screen.getByTestId("split-balance-row-Alice-Bob")).toBeTruthy();
      expect(screen.getByTestId("split-balance-row-Bob-Carol")).toBeTruthy();
    });
    expect(screen.queryByTestId("split-balance-row-Alice-Carol")).toBeNull();

    // On: the real Simplify action.
    fireEvent.press(screen.getByTestId("split-summary-simplify"));

    await waitFor(() => {
      expect(screen.getByTestId("split-balance-row-Alice-Carol")).toBeTruthy();
    });
    await waitFor(() => {
      expect(screen.queryByTestId("split-balance-row-Alice-Bob")).toBeNull();
      expect(screen.queryByTestId("split-balance-row-Bob-Carol")).toBeNull();
    });
  });

  it("offers Simplify when all three Balances cancel out", async () => {
    const trip = makeChain();
    // Carol owes Alice 10, completing the cycle.
    addExpense(
      trip,
      buildExpense(trip, {
        amount: 20,
        whoPaid: "Alice",
        splitList: equalSplit(20, ["Carol", "Alice"]),
      })
    );
    const screen = renderSummary(trip);

    await screen.findByTestId("split-balance-row-Carol-Alice");
    expect(screen.getByTestId("split-balance-row-Alice-Bob")).toBeTruthy();
    expect(screen.getByTestId("split-balance-row-Bob-Carol")).toBeTruthy();
    fireEvent.press(screen.getByTestId("split-summary-simplify"));

    expect(await screen.findByText("No open balances")).toBeTruthy();
    expect(screen.queryAllByTestId(/^split-balance-row-/)).toHaveLength(0);
    expect(screen.queryByTestId("split-summary-simplify")).toBeNull();
  });
});
