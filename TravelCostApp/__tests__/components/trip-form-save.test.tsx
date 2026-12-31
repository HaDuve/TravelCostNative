import * as React from "react";
import { act, fireEvent, waitFor } from "@testing-library/react-native";

import TripForm from "../../components/ManageTrip/TripForm";
import { isPremiumMember } from "../../components/Premium/PremiumConstants";
import { i18n } from "../../i18n/i18n";
import { activateTrip } from "../../util/activate-trip";
import {
  fetchTrip,
  storeTrip,
  updateTrip,
  updateTripHistory,
} from "../../util/http";
import { getTripData } from "../../util/trip";
import { renderWithAppProviders } from "../fixtures/app-providers";

jest.mock("../../hooks/useConfirmDiscard", () => ({
  useConfirmDiscard: () => (leave: () => void) => leave(),
}));
jest.mock("../../util/activate-trip", () => ({ activateTrip: jest.fn() }));
jest.mock("../../util/error", () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock("../../util/http", () => ({
  fetchTrip: jest.fn(),
  putTravelerInTrip: jest.fn(),
  storeTrip: jest.fn(),
  updateTrip: jest.fn(),
  updateTripHistory: jest.fn(),
}));
jest.mock("../../util/trip", () => ({
  ...jest.requireActual("../../util/trip"),
  getTripData: jest.fn(),
}));
jest.mock("../../util/vexo-tracking", () => ({ trackEvent: jest.fn() }));
jest.mock("../../components/Premium/PremiumConstants", () => ({
  isPremiumMember: jest.fn(async () => true),
}));
jest.mock("../../components/Currency/CurrencyPicker", () => () => null);
jest.mock("../../components/UI/DatePickerModal", () => () => null);
jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light" },
}));

const lisbon = {
  tripName: "Lisbon",
  tripCurrency: "EUR",
  totalBudget: "900",
  dailyBudget: "45",
};

function renderForm(
  params: { tripId?: string; mode?: string },
  trip = {},
  expenses = {}
) {
  const navigation = {
    goBack: jest.fn(),
    navigate: jest.fn(),
    pop: jest.fn(),
    popTo: jest.fn(),
  };
  const screen = renderWithAppProviders(
    <TripForm navigation={navigation} route={{ params }} />,
    {
      network: { isConnected: true, strongConnection: true },
      trip: { tripid: "t1", getcurrentTrip: () => ({ tripid: "t1" }), ...trip },
      user: { tripHistory: ["t1", "t2"], setTripHistory: jest.fn() },
      expenses: { expenses: [], ...expenses },
    }
  );
  return { screen, navigation };
}

describe("TripForm saving", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(fetchTrip).mockResolvedValue(lisbon);
    jest.mocked(storeTrip).mockResolvedValue("t3");
    jest.mocked(updateTrip).mockResolvedValue(undefined);
  });

  it("keeps the form and what was typed when saving fails", async () => {
    jest.mocked(updateTrip).mockRejectedValueOnce(new Error("offline"));
    const { screen, navigation } = renderForm({ tripId: "t2" });

    fireEvent.changeText(await screen.findByTestId("trip-form-name"), "Porto");
    fireEvent.press(screen.getByTestId("trip-form-save"));

    expect(await screen.findByText(i18n.t("tripFormSaveFailed"))).toBeTruthy();
    expect(screen.getByDisplayValue("Porto")).toBeTruthy();
    expect(navigation.pop).not.toHaveBeenCalled();

    fireEvent.press(screen.getByTestId("trip-form-save"));
    await waitFor(() => expect(navigation.pop).toHaveBeenCalledTimes(1));
  });

  it("does not switch the Active trip by editing another one", async () => {
    const { screen, navigation } = renderForm({ tripId: "t2" });

    fireEvent.changeText(await screen.findByTestId("trip-form-name"), "Porto");
    fireEvent.press(screen.getByTestId("trip-form-save"));

    await waitFor(() => expect(navigation.pop).toHaveBeenCalled());
    expect(updateTrip).toHaveBeenCalledWith(
      "t2",
      expect.objectContaining({ tripName: "Porto", totalBudget: "900" })
    );
    expect(activateTrip).not.toHaveBeenCalled();
  });

  it("leaves the ledger alone when the Active trip is edited", async () => {
    // Expenses can arrive while the edit is sent: writing the list from
    // before it back would drop them.
    jest.mocked(activateTrip).mockImplementationOnce(async (tripid, deps) => {
      const expenses = await deps.getAllExpenses(tripid, deps.uid);
      deps.setExpenses(expenses);
      deps.setExpensesCache(expenses);
      return { tripid, tripData: lisbon };
    });
    const setExpenses = jest.fn();
    const { screen, navigation } = renderForm(
      { tripId: "t1" },
      {},
      { setExpenses }
    );

    fireEvent.changeText(await screen.findByTestId("trip-form-name"), "Porto");
    fireEvent.press(screen.getByTestId("trip-form-save"));

    await waitFor(() => expect(navigation.pop).toHaveBeenCalled());
    expect(activateTrip).toHaveBeenCalled();
    expect(setExpenses).not.toHaveBeenCalled();
  });

  it("offers a retry instead of an empty form when loading fails", async () => {
    jest.mocked(fetchTrip).mockRejectedValueOnce(new Error("offline"));
    const { screen } = renderForm({ tripId: "t2" });

    expect(await screen.findByText(i18n.t("tripFormLoadFailed"))).toBeTruthy();
    expect(screen.queryByTestId("trip-form-save")).toBeNull();

    fireEvent.press(screen.getByTestId("trip-form-retry"));
    expect(await screen.findByDisplayValue("Lisbon")).toBeTruthy();
  });

  it("keeps the settlement marker of the Active trip", async () => {
    const { screen } = renderForm(
      { tripId: "t1" },
      { getcurrentTrip: () => ({ tripid: "t1", isPaid: "paid" }) }
    );

    fireEvent.changeText(screen.getByTestId("trip-form-name"), "Japan 2027");
    fireEvent.press(screen.getByTestId("trip-form-save"));

    await waitFor(() =>
      expect(activateTrip).toHaveBeenCalledWith(
        "t1",
        expect.objectContaining({
          tripData: expect.objectContaining({
            tripName: "Japan 2027",
            isPaid: "paid",
          }),
        })
      )
    );
  });

  it("says that the free budgets are used up before the form is filled in", async () => {
    jest.mocked(isPremiumMember).mockResolvedValueOnce(false);
    jest.mocked(getTripData).mockResolvedValue(lisbon as never);
    const { screen } = renderForm({ mode: "addAnother" });

    expect(
      await screen.findByText(i18n.t("freeLimitBudgets", { count: 2 }))
    ).toBeTruthy();
    expect(storeTrip).not.toHaveBeenCalled();
  });

  it("creates one budget on a double tap", async () => {
    let finish: (tripid: string) => void = () => {};
    jest.mocked(storeTrip).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    const { screen, navigation } = renderForm({});

    fireEvent.changeText(screen.getByTestId("trip-form-name"), "Japan 2027");
    fireEvent.press(screen.getByTestId("trip-form-confirm"));
    fireEvent.press(screen.getByTestId("trip-form-confirm"));
    await waitFor(() => expect(storeTrip).toHaveBeenCalled());
    await act(async () => finish("t3"));

    await waitFor(() =>
      expect(navigation.popTo).toHaveBeenCalledWith("Home", {
        screen: "RecentExpenses",
      })
    );
    expect(storeTrip).toHaveBeenCalledTimes(1);
  });

  it("finishes a creation that failed halfway instead of starting another", async () => {
    jest.mocked(updateTripHistory).mockRejectedValueOnce(new Error("offline"));
    const { screen, navigation } = renderForm({});

    fireEvent.changeText(screen.getByTestId("trip-form-name"), "Japan 2027");
    fireEvent.press(screen.getByTestId("trip-form-confirm"));
    expect(await screen.findByText(i18n.t("tripFormSaveFailed"))).toBeTruthy();

    fireEvent.changeText(screen.getByTestId("trip-form-name"), "Japan 2028");
    fireEvent.press(screen.getByTestId("trip-form-confirm"));

    await waitFor(() => expect(navigation.popTo).toHaveBeenCalled());
    expect(storeTrip).toHaveBeenCalledTimes(1);
    expect(updateTrip).toHaveBeenCalledWith(
      "t3",
      expect.objectContaining({ tripName: "Japan 2028" })
    );
    expect(activateTrip).toHaveBeenCalledWith("t3", expect.anything());
  });
});
