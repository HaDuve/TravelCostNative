import * as React from "react";
import { LinearGradient } from "expo-linear-gradient";
import { fireEvent, waitFor, within } from "@testing-library/react-native";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light" },
}));

jest.mock("@react-navigation/native", () => {
  const React = require("react");
  const actual = jest.requireActual("@react-navigation/native");
  return {
    ...actual,
    useFocusEffect: (callback: () => void | (() => void)) => {
      React.useEffect(() => callback(), [callback]);
    },
  };
});

jest.mock("../../store/mmkv", () => ({
  getMMKVString: jest.fn(() => new Date().toISOString()),
  getMMKVObject: jest.fn(() => [
    { tripid: "t1", tripname: "Japan 2026", selected: true },
  ]),
  setMMKVObject: jest.fn(),
  setMMKVString: jest.fn(),
  MMKV_KEYS: {
    ALL_TRIPS_AS_OBJECT: "allTripsAsObject",
    ALL_TRIPS_AS_OBJECT_CACHE_ISO_DATE: "allTripsAsObjectCacheIsoDate",
  },
}));

jest.mock("../../util/http", () => ({
  fetchTripName: jest.fn(async () => "Japan 2026"),
  lookUpTripName: jest.fn(async () => ""),
}));

jest.mock("../../util/trip", () => ({ getTripData: jest.fn() }));

import TripSummaryScreen from "../../screens/TripSummaryScreen";
import { renderWithAppProviders } from "../fixtures/app-providers";
import { i18n } from "../../i18n/i18n";
import { getMMKVObject } from "../../store/mmkv";
import { fetchTripName, lookUpTripName } from "../../util/http";
import { getTripData } from "../../util/trip";
import { assertNoNestedVerticalFlatLists } from "../../test-utils/scroll-composition";
import { Colors } from "../../constants/theme";
import { makeExpense } from "../fixtures/expense";
import { StyleSheet } from "react-native";

function renderSummary({ tripHistory = ["t1"] } = {}) {
  const navigation = { navigate: jest.fn(), pop: jest.fn() };
  const screen = renderWithAppProviders(
    <TripSummaryScreen navigation={navigation as any} />,
    {
      trip: {
        getcurrentTrip: () => ({ tripid: "t1", tripCurrency: "EUR" }),
      },
      user: { tripHistory },
    }
  );
  return { screen, navigation };
}

describe("TripSummaryScreen", () => {
  beforeEach(() => {
    jest
      .mocked(getMMKVObject)
      .mockReturnValue([
        { tripid: "t1", tripname: "Japan 2026", selected: true },
      ]);
  });

  // The whole screen used to be wrapped in a one-shot reanimated `entering`
  // animation; on a modal screen that animation can be dropped during the
  // transition, leaving the content stuck at opacity 0. The content must
  // render regardless of any entering animation.
  it("renders the My Budgets section without depending on an entering animation", async () => {
    const navigation = { navigate: jest.fn(), pop: jest.fn(), goBack: jest.fn() };

    const screen = renderWithAppProviders(
      <TripSummaryScreen navigation={navigation as any} />,
      {
        user: {
          userName: "Alice",
          freshlyCreated: false,
          tripHistory: ["t1"],
        },
      }
    );

    await waitFor(() => {
      expect(screen.getByText(i18n.t("myBudgets"))).toBeTruthy();
    });
  });

  it("does not nest vertical FlatList inside ScrollView", async () => {
    const navigation = { navigate: jest.fn(), pop: jest.fn(), goBack: jest.fn() };

    const screen = renderWithAppProviders(
      <TripSummaryScreen navigation={navigation as any} />,
      {
        user: {
          userName: "Alice",
          freshlyCreated: false,
          tripHistory: ["t1"],
        },
      }
    );

    await waitFor(() => {
      expect(screen.getByText("Japan 2026")).toBeTruthy();
    });

    assertNoNestedVerticalFlatLists(screen.root);
  });

  it("lists the budgets as checkboxes that say whether they are added up", async () => {
    const { screen } = renderSummary();
    const budget = await screen.findByTestId("trip-summary-trip-t1");

    expect(budget.props.accessibilityRole).toBe("checkbox");
    expect(budget.props.accessibilityState).toEqual({ checked: true });
    expect(within(budget).getByText("Japan 2026")).toBeTruthy();
    expect(within(budget).getByTestId("icon-checkmark-circle")).toBeTruthy();

    fireEvent.press(budget);

    const unchecked = screen.getByTestId("trip-summary-trip-t1");
    expect(unchecked.props.accessibilityState).toEqual({ checked: false });
    expect(within(unchecked).getByTestId("icon-ellipse-outline")).toBeTruthy();
  });

  it("leads with adding up, offers charts and closes through the X", async () => {
    const { screen, navigation } = renderSummary();
    const background = (testID: string) => {
      const rawStyle = screen.getByTestId(testID).props.style;
      return (
        StyleSheet.flatten(
          typeof rawStyle === "function"
            ? rawStyle({ pressed: false })
            : rawStyle
        ) as Record<string, unknown>
      ).backgroundColor;
    };

    expect(await screen.findByTestId("trip-summary-summary")).toBeTruthy();
    expect(screen.getByTestId("trip-summary-charts")).toBeTruthy();
    // one main action in the brand color; the lime gradient is Premium's
    expect(background("trip-summary-summary")).toBe(Colors.brand);
    expect(background("trip-summary-charts")).toBe(Colors.surface);
    // the one gradient is the soft edge under the header
    expect(
      screen
        .UNSAFE_queryAllByType(LinearGradient)
        .map((gradient) => gradient.props.testID)
    ).toEqual(["modal-screen-header-fade"]);
    expect(
      within(screen.getByTestId("trip-summary-footer")).getByTestId(
        "trip-summary-summary"
      )
    ).toBeTruthy();

    fireEvent.press(screen.getByTestId("trip-summary-close"));
    expect(navigation.pop).toHaveBeenCalledTimes(1);
  });

  it("replaces the adding-up action by the totals once they are there", async () => {
    jest.mocked(getTripData).mockResolvedValue({
      expenses: [makeExpense({ id: "e1", calcAmount: 75 })],
      tripCurrency: "EUR",
      totalBudget: "3000",
      travellers: [{ uid: "u1", userName: "Alice" }],
    } as never);
    const { screen } = renderSummary();

    fireEvent.press(await screen.findByTestId("trip-summary-summary"));

    expect(await screen.findByTestId("trip-summary-totals")).toBeTruthy();
    expect(screen.queryByTestId("trip-summary-summary")).toBeNull();
    // the charts stay
    expect(screen.getByTestId("trip-summary-charts")).toBeTruthy();
  });

  it("asks for a budget when none is selected", async () => {
    const { screen } = renderSummary();

    fireEvent.press(await screen.findByText("Japan 2026"));

    expect(screen.getByText(i18n.t("summarySelectOne"))).toBeTruthy();
    fireEvent.press(screen.getByTestId("trip-summary-summary"));
    fireEvent.press(screen.getByTestId("trip-summary-charts"));
    expect(screen.queryByTestId("trip-summary-totals")).toBeNull();
  });

  it("opens charts with the Expenses of the selected budgets right away", async () => {
    const { screen, navigation } = renderSummary();

    fireEvent.press(await screen.findByTestId("trip-summary-charts"));

    await waitFor(() =>
      expect(navigation.navigate).toHaveBeenCalledWith(
        "FilteredPieCharts",
        expect.objectContaining({
          expenses: [expect.objectContaining({ id: "e1" })],
        })
      )
    );
  });

  it("says which budget is missing from the totals", async () => {
    jest.mocked(getMMKVObject).mockReturnValue([
      { tripid: "t1", tripname: "Japan 2026", selected: true },
      { tripid: "t2", tripname: "Lisbon", selected: true },
    ]);
    jest.mocked(getTripData).mockRejectedValue(new Error("offline"));
    const { screen } = renderSummary({ tripHistory: ["t1", "t2"] });

    fireEvent.press(await screen.findByTestId("trip-summary-summary"));

    expect(
      await screen.findByText(i18n.t("summaryMissing", { names: "Lisbon" }))
    ).toBeTruthy();
    expect(screen.getByText("€75")).toBeTruthy();
  });

  it("lists a budget that was added after today's list was saved", async () => {
    jest.mocked(fetchTripName).mockResolvedValue("Lisbon");
    const { screen } = renderSummary({ tripHistory: ["t1", "t2"] });

    expect(await screen.findByText("Lisbon")).toBeTruthy();
  });

  it("offers a retry when the budgets cannot be loaded", async () => {
    jest.mocked(fetchTripName).mockResolvedValue(undefined);
    jest.mocked(lookUpTripName).mockRejectedValueOnce(new Error("offline"));
    const { screen } = renderSummary({ tripHistory: ["t1", "t2"] });

    fireEvent.press(await screen.findByTestId("trip-summary-retry"));

    expect(await screen.findByText(i18n.t("unnamedBudget"))).toBeTruthy();
  });

  it("shows the Active trip name from context when the daily cache is stale", async () => {
    const navigation = { navigate: jest.fn(), pop: jest.fn(), goBack: jest.fn() };

    const screen = renderWithAppProviders(
      <TripSummaryScreen navigation={navigation as any} />,
      {
        trip: {
          tripid: "t1",
          tripName: "Home budget",
          tripCurrency: "EUR",
        },
        user: {
          userName: "Alice",
          freshlyCreated: false,
          tripHistory: ["t1"],
        },
      }
    );

    await waitFor(() => {
      expect(screen.getByText("Home budget")).toBeTruthy();
    });
  });
});
