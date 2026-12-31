/** Selecting Expenses in the list and moving them to another Trip. */
import * as React from "react";
import { Alert } from "react-native";
import { act, fireEvent, waitFor } from "@testing-library/react-native";

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({
    navigate: jest.fn(),
    popToTop: jest.fn(),
    addListener: () => () => {},
  }),
}));
jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light" },
}));
jest.mock("../../util/vexo-tracking", () => ({ trackEvent: jest.fn() }));
jest.mock("../../components/ExpensesOutput/ExpenseCountryFlag", () => () => null);
jest.mock("../../util/connectionSpeed", () => ({
  isConnectionFastEnough: jest.fn(async () => ({ isFastEnough: true })),
}));
jest.mock("../../util/active-trip-id", () => ({
  getActiveTripId: jest.fn(async () => "t1"),
}));
jest.mock("../../util/http", () => ({
  appendSplitHistoryEntry: jest.fn(async () => undefined),
  deleteExpense: jest.fn(async () => undefined),
  fetchTrip: jest.fn(async () => ({ tripCurrency: "EUR" })),
  fetchTripName: jest.fn(async (id: string) => (id === "t1" ? "Japan" : "Korea")),
  storeExpenseWithId: jest.fn(async (_t, _u, id) => id),
  touchAllTravelers: jest.fn(async () => {}),
}));

import ExpensesList from "../../components/ExpensesOutput/ExpensesList";
import {
  appendSplitHistoryEntry,
  deleteExpense,
  fetchTripName,
  storeExpenseWithId,
} from "../../util/http";
import { makeExpense } from "../fixtures/expense";
import { renderWithAppProviders } from "../fixtures/app-providers";

const MOVE = "icon-arrow-undo-outline";
const SELECT = "icon-ellipsis-horizontal-circle-outline";
const SELECT_ALL = "icon-checkmark-done-outline";

afterEach(() => jest.restoreAllMocks());

it("moves the selected Expenses and writes the history of both Trips", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const expenses = [
    makeExpense({ id: "e1", description: "ramen" }),
    makeExpense({ id: "e2", description: "sushi" }),
  ];
  const deleteLocally = jest.fn();
  const screen = renderWithAppProviders(
    <ExpensesList
      expenses={[...expenses]}
      showSumForTravellerName=""
      isFiltered={false}
      refreshControl={undefined}
      refreshing={false}
    />,
    {
      wrapNavigation: false,
      user: { periodName: "month", tripHistory: ["t1", "t2"] },
      network: { isConnected: true, strongConnection: true },
      expenses: { expenses, deleteExpense: deleteLocally },
    }
  );
  await waitFor(() => expect(fetchTripName).toHaveBeenCalledTimes(2));

  fireEvent.press(screen.getByTestId(SELECT));
  fireEvent.press(await screen.findByTestId(SELECT_ALL));
  await screen.findByTestId("icon-close-outline");
  fireEvent.press(screen.getByTestId(MOVE));
  const buttons = alert.mock.calls[0][2];
  await act(async () => {
    await buttons?.find((button) => button.text === "Korea")?.onPress?.();
  });

  expect((storeExpenseWithId as jest.Mock).mock.calls.map(([trip]) => trip)).toEqual([
    "t2",
    "t2",
  ]);
  expect((deleteExpense as jest.Mock).mock.calls).toEqual([
    ["t1", "u1", "e1"],
    ["t1", "u1", "e2"],
  ]);
  expect(deleteLocally.mock.calls).toEqual([["e1"], ["e2"]]);
  // The list finds an Expense by its id: moving must not change the original.
  expect(expenses.map((e) => e.id)).toEqual(["e1", "e2"]);
  expect(
    (appendSplitHistoryEntry as jest.Mock).mock.calls.map(([trip, entry]) => [
      trip,
      entry.kind,
      entry.description,
      entry.byName,
    ])
  ).toEqual([
    ["t2", "added", "ramen", "Alice"],
    ["t1", "deleted", "ramen", "Alice"],
    ["t2", "added", "sushi", "Alice"],
    ["t1", "deleted", "sushi", "Alice"],
  ]);
});
