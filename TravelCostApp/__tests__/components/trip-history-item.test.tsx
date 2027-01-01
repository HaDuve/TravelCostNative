import * as React from "react";
import { Pressable, StyleSheet } from "react-native";
import { fireEvent, waitFor } from "@testing-library/react-native";

import TripHistoryItem from "../../components/ProfileOutput/TripHistoryItem";
import { Colors, Pressed } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";
import { getMMKVObject, setMMKVObject } from "../../store/mmkv";
import { renderWithAppProviders } from "../fixtures/app-providers";
import { makeExpense } from "../fixtures/expense";

jest.mock("../../util/vexo-tracking", () => ({
  trackEvent: jest.fn(),
}));

jest.mock("../../util/http", () => ({
  fetchTripName: jest.fn(async () => "Japan 2026"),
  getAllExpenses: jest.fn(async () => []),
  getTravellers: jest.fn(async () => [{ uid: "u1", userName: "Alice" }]),
  getTripData: jest.fn(async () => ({
    dailyBudget: "100",
    totalBudget: "3000",
    tripCurrency: "EUR",
  })),
}));

jest.mock("../../util/trip", () => ({
  getTripData: jest.fn(),
}));

jest.mock("../../store/mmkv", () => {
  const actual = jest.requireActual("../../store/mmkv-keys");
  return {
    getMMKVObject: jest.fn(() => null),
    setMMKVObject: jest.fn(),
    getMMKVString: jest.fn(() => ""),
    setMMKVString: jest.fn(),
    MMKV_KEYS: actual.MMKV_KEYS,
    MMKV_KEY_PATTERNS: actual.MMKV_KEY_PATTERNS,
  };
});

const { getTripData } = jest.requireMock("../../util/trip") as {
  getTripData: jest.Mock;
};
const http = jest.requireMock("../../util/http") as {
  fetchTripName: jest.Mock;
  getTravellers: jest.Mock;
};

function getPressedPressableStyle(
  screen: ReturnType<typeof renderWithAppProviders>
) {
  screen.getByTestId(/^trip-history-card-/);
  const pressable = screen.UNSAFE_getByType(Pressable);
  const rawStyle = pressable.props.style;
  return StyleSheet.flatten(
    typeof rawStyle === "function" ? rawStyle({ pressed: true }) : rawStyle
  );
}

function expectPressedTripListItemStyle(
  screen: ReturnType<typeof renderWithAppProviders>
) {
  expect(getPressedPressableStyle(screen)).toEqual(Pressed.scale);
}

/** Color and filled share of the meter under the amounts. */
function meter(screen: ReturnType<typeof renderWithAppProviders>) {
  const [fill] = screen.getByTestId("trip-card-meter").children;
  const style =
    fill && typeof fill !== "string"
      ? (StyleSheet.flatten(fill.props.style) as Record<string, unknown>)
      : {};
  return { color: style.backgroundColor, width: style.width };
}

describe("TripHistoryItem", () => {
  beforeEach(() => {
    jest.mocked(setMMKVObject).mockClear();
    getTripData.mockResolvedValue({
      dailyBudget: "100",
      totalBudget: "3000",
      tripCurrency: "EUR",
      startDate: "2026-01-01",
      endDate: "2026-01-31",
    });
    http.fetchTripName.mockResolvedValue("Japan 2026");
    http.getTravellers.mockResolvedValue([{ uid: "u1", userName: "Alice" }]);
  });

  it("uses the trip list pressed style after trip data has loaded", async () => {
    const screen = renderWithAppProviders(
      <TripHistoryItem tripid="t1" trips={["t1"]} />,
      {
        trip: { tripid: "t1" },
        expenses: { expenses: [], getExpensesSum: () => 0 },
      }
    );

    await waitFor(() => {
      expect(screen.getByTestId("trip-history-card-t1")).toBeTruthy();
    });

    expectPressedTripListItemStyle(screen);
  });

  it.each(["3500", "900"])(
    "shows a set total budget of %s instead of ∞",
    async (totalBudget) => {
      const screen = renderWithAppProviders(
        <TripHistoryItem tripid="t1" trips={["t1"]} />,
        {
          trip: { tripid: "t1", tripCurrency: "EUR", totalBudget },
          expenses: { expenses: [], getExpensesSum: () => 0 },
        }
      );

      await waitFor(() => {
        expect(
          screen.getByText(`€${Number(totalBudget).toLocaleString("en-US")}`)
        ).toBeTruthy();
      });
      expect(screen.queryByText("∞")).toBeNull();
    }
  );

  describe("daily budget without a total budget", () => {
    // Ten days into the trip at 60 per day.
    beforeEach(() => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date("2026-01-15T12:00:00.000Z"));
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    const dailyOnly = {
      dailyBudget: "60",
      totalBudget: "0",
      tripCurrency: "EUR",
      startDate: "2026-01-06",
      endDate: "2026-02-28",
    };

    it("is green while average daily spend is within the daily budget", async () => {
      const expenses = [
        makeExpense({ id: "e1", calcAmount: 300 }),
        makeExpense({
          id: "prepaid",
          calcAmount: 5000,
          date: new Date("2026-02-01T12:00:00.000Z"),
        }),
      ];
      const screen = renderWithAppProviders(
        <TripHistoryItem tripid="t1" trips={["t1"]} />,
        { trip: { tripid: "t1", ...dailyOnly }, expenses: { expenses } }
      );

      await waitFor(() => {
        expect(meter(screen)).toEqual({ color: Colors.brand2, width: "50%" });
      });
    });

    it("is red once average daily spend exceeds the daily budget", async () => {
      const screen = renderWithAppProviders(
        <TripHistoryItem tripid="t1" trips={["t1"]} />,
        {
          trip: { tripid: "t1", ...dailyOnly },
          expenses: { expenses: [makeExpense({ calcAmount: 700 })] },
        }
      );

      await waitFor(() => {
        expect(meter(screen)).toEqual({ color: Colors.negative, width: "100%" });
      });
      expect(StyleSheet.flatten(screen.getByText("∞").props.style).color).toBe(
        Colors.negativeText
      );
    });
  });

  it("uses the trip list pressed style while trip data is loading", () => {
    getTripData.mockImplementation(() => new Promise(() => {}));
    http.fetchTripName.mockImplementation(() => new Promise(() => {}));
    http.getTravellers.mockImplementation(() => new Promise(() => {}));

    const screen = renderWithAppProviders(
      <TripHistoryItem tripid="t2" trips={["t1", "t2"]} />,
      {
        trip: { tripid: "t1" },
        expenses: { expenses: [], getExpensesSum: () => 0 },
      }
    );

    expect(screen.getByTestId("trip-history-card-t2")).toBeTruthy();
    expectPressedTripListItemStyle(screen);
  });

  describe("a budget that is not active", () => {
    const network = { isConnected: true, strongConnection: true };
    const renderOther = (props = {}) =>
      renderWithAppProviders(
        <TripHistoryItem tripid="t2" trips={["t1", "t2"]} {...props} />,
        { trip: { tripid: "t1" }, network }
      );

    it("switches from the card, once at a time", async () => {
      const onSwitch = jest.fn();
      const screen = renderOther({ onSwitch });

      fireEvent.press(await screen.findByTestId("trip-switch-t2"));
      expect(onSwitch).toHaveBeenCalledWith("t2");

      screen.rerender(
        <TripHistoryItem
          tripid="t2"
          trips={["t1", "t2"]}
          onSwitch={onSwitch}
          switchingTripId="t2"
        />
      );
      expect(screen.getByTestId("trip-switching-t2")).toBeTruthy();
      expect(screen.queryByTestId("trip-switch-t2")).toBeNull();
    });

    it("says that it could not be loaded and loads again on tap", async () => {
      getTripData.mockRejectedValueOnce(new Error("offline"));
      const screen = renderOther({ onSwitch: jest.fn() });

      expect(await screen.findByText(i18n.t("budgetLoadFailed"))).toBeTruthy();
      expect(screen.queryByTestId("trip-switch-t2")).toBeNull();
      expect(setMMKVObject).not.toHaveBeenCalled();

      fireEvent.press(screen.getByTestId("trip-history-card-t2"));
      expect(await screen.findByText("Japan 2026")).toBeTruthy();
    });

    it("keeps showing the last known numbers when loading fails", async () => {
      jest.mocked(getMMKVObject).mockReturnValue({
        tripName: "Lisbon",
        isImplicitDefault: false,
        tripCurrency: "EUR",
        totalBudget: "900",
        dailyBudget: "45",
        travellers: [],
        sumOfExpenses: 112,
        expenseCount: 3,
        progress: 0.12,
      });
      getTripData.mockRejectedValueOnce(new Error("offline"));
      const screen = renderOther();

      await waitFor(() => expect(getTripData).toHaveBeenCalled());
      expect(screen.getByText("Lisbon")).toBeTruthy();
      expect(screen.getByText("€900")).toBeTruthy();
      expect(setMMKVObject).not.toHaveBeenCalled();
      jest.mocked(getMMKVObject).mockReturnValue(null);
    });
  });

  it("shows only what was spent for a budget-free trip", () => {
    const screen = renderWithAppProviders(
      <TripHistoryItem tripid="t1" trips={["t1"]} />,
      {
        trip: { tripid: "t1", totalBudget: "0", dailyBudget: "0" },
        expenses: { expenses: [makeExpense({ calcAmount: 75 })] },
      }
    );

    expect(screen.getByText("€75")).toBeTruthy();
    expect(screen.queryByTestId("trip-card-meter")).toBeNull();
    expect(screen.queryByText("∞")).toBeNull();
  });

  it("lets the amounts grow with the text size only as far as their line has room", async () => {
    const screen = renderWithAppProviders(
      <TripHistoryItem tripid="t1" trips={["t1"]} />,
      {
        trip: {
          tripid: "t1",
          tripCurrency: "EUR",
          totalBudget: "1500",
          dailyBudget: "60",
        },
        expenses: { expenses: [makeExpense({ calcAmount: 888.29 })] },
      }
    );

    const budget = await waitFor(() => screen.getByText("€1,500"));
    const spent = screen.getByText("€888.29");
    const daily = screen.getByText(new RegExp(`^${i18n.t("daily")}: `));

    // At the largest text size the card read "888,29 €/1.5": the budget was gone.
    for (const amount of [spent, budget, daily]) {
      expect(amount.props.maxFontSizeMultiplier).toBeLessThanOrEqual(1.3);
      expect(amount.props.numberOfLines).toBe(1);
    }
  });

  it("holds the amount of a budget-free trip to the same size", () => {
    const screen = renderWithAppProviders(
      <TripHistoryItem tripid="t1" trips={["t1"]} />,
      {
        trip: { tripid: "t1", totalBudget: "0", dailyBudget: "0" },
        expenses: { expenses: [makeExpense({ calcAmount: 75 })] },
      }
    );

    expect(
      screen.getByText("€75").props.maxFontSizeMultiplier
    ).toBeLessThanOrEqual(1.3);
  });
});
