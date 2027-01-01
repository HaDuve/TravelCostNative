import * as React from "react";
import { fireEvent, waitFor, within } from "@testing-library/react-native";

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
import { i18n } from "../../i18n/i18n";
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

    // Simplified, nobody has to pay anybody: that is not "no open Balances".
    const empty = await screen.findByTestId("split-summary-cancel-out");
    expect(within(empty).getByText(i18n.t("balancesCancelOutTitle"))).toBeTruthy();
    expect(within(empty).getByText(i18n.t("balancesCancelOutText"))).toBeTruthy();
    expect(screen.queryByText(i18n.t("noOpenSplits"))).toBeNull();
    expect(screen.queryAllByTestId(/^split-balance-row-/)).toHaveLength(0);
    // The Balances are still open, so they can still be settled.
    expect(screen.getByTestId("split-summary-settle")).toBeTruthy();

    // The switch stays, to get back to every Balance.
    expect(
      screen.getByTestId("split-summary-simplify").props.accessibilityState
    ).toEqual({ selected: true });
    fireEvent.press(screen.getByTestId("split-summary-view-all"));

    expect(await screen.findByTestId("split-balance-row-Carol-Alice")).toBeTruthy();
    expect(screen.queryAllByTestId(/^split-balance-row-/)).toHaveLength(3);
    expect(screen.queryByTestId("split-summary-cancel-out")).toBeNull();
  });

  it("offers no switch when simplifying would change nothing", async () => {
    const trip = makeTrip(["Alice", "Bob"]);
    addExpense(
      trip,
      buildExpense(trip, {
        amount: 20,
        whoPaid: "Bob",
        splitList: equalSplit(20, ["Alice", "Bob"]),
      })
    );
    const screen = renderSummary(trip);

    await screen.findByTestId("split-balance-row-Alice-Bob");
    expect(screen.queryByTestId("split-summary-view")).toBeNull();
    expect(screen.queryByTestId("split-summary-simplify")).toBeNull();
  });

  it("adds up what the signed-in Traveller owes and gets back from the rows shown", async () => {
    const screen = renderSummary(makeChain());

    await screen.findByTestId("split-balance-row-Alice-Bob");
    // Alice owes Bob 10 and nobody owes her
    expect(screen.getByTestId("split-summary-total-owe").props.children).toMatch(
      /10/
    );
    expect(
      screen.getByTestId("split-summary-total-back").props.children
    ).toMatch(/0/);

    fireEvent.press(screen.getByTestId("split-summary-simplify"));

    // simplified she owes Carol instead: still 10
    await screen.findByTestId("split-balance-row-Alice-Carol");
    expect(screen.getByTestId("split-summary-total-owe").props.children).toMatch(
      /10/
    );
  });
});
