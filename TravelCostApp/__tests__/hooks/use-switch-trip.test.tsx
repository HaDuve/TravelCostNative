import * as React from "react";
import { Alert, Text } from "react-native";
import { act, fireEvent, waitFor } from "@testing-library/react-native";
import Toast from "react-native-toast-message";

import { useSwitchTrip } from "../../components/ProfileOutput/use-switch-trip";
import { i18n } from "../../i18n/i18n";
import { activateTrip } from "../../util/activate-trip";
import { renderWithAppProviders } from "../fixtures/app-providers";
import { makeExpense } from "../fixtures/expense";

jest.mock("../../util/activate-trip", () => ({ activateTrip: jest.fn() }));
jest.mock("../../util/http", () => ({}));
jest.mock("../../util/error", () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock("../../util/vexo-tracking", () => ({ trackEvent: jest.fn() }));
jest.mock("react-native-toast-message", () => ({
  __esModule: true,
  default: { show: jest.fn() },
}));
jest.mock("../../store/mmkv", () => ({
  MMKV_KEYS: {},
  setMMKVObject: jest.fn(),
}));
jest.mock("../../store/secure-storage", () => ({
  secureStoreGetItem: jest.fn(),
  secureStoreSetItem: jest.fn(),
}));

const activateTripMock = jest.mocked(activateTrip);
const expenses = [makeExpense({ id: "e1" })];

function SwitchButton() {
  const { switchTrip, switchingTripId } = useSwitchTrip();
  return (
    <Text testID="switch" onPress={() => void switchTrip("t2")}>
      {switchingTripId ?? "idle"}
    </Text>
  );
}

function renderSwitch({ isConnected = true } = {}) {
  const loadCatListFromAsyncInCtx = jest.fn(async () => {});
  const screen = renderWithAppProviders(<SwitchButton />, {
    trip: { tripid: "t1", getcurrentTrip: () => ({ tripid: "t1" }) },
    user: { loadCatListFromAsyncInCtx },
    expenses: { expenses, setExpenses: jest.fn() },
    network: { isConnected },
  });
  return { screen, loadCatListFromAsyncInCtx };
}

describe("useSwitchTrip", () => {
  beforeEach(() => jest.clearAllMocks());

  it("switches once on a double tap, with the other trip's own categories", async () => {
    let finish: () => void = () => {};
    activateTripMock.mockReturnValue(
      new Promise((resolve) => {
        finish = () =>
          resolve({ tripid: "t2", tripData: { tripName: "Lisbon" } });
      })
    );
    const { screen, loadCatListFromAsyncInCtx } = renderSwitch();

    fireEvent.press(screen.getByTestId("switch"));
    fireEvent.press(screen.getByTestId("switch"));
    expect(screen.getByText("t2")).toBeTruthy();
    await act(async () => finish());

    expect(activateTripMock).toHaveBeenCalledTimes(1);
    expect(loadCatListFromAsyncInCtx).toHaveBeenCalledWith("t2");
    expect(activateTripMock).toHaveBeenCalledWith(
      "t2",
      expect.objectContaining({ previousExpensesSnapshot: expenses })
    );
    expect(Toast.show).toHaveBeenCalledWith({
      type: "success",
      text1: i18n.t("leaveTripNowShowing", { name: "Lisbon" }),
    });
    expect(screen.getByText("idle")).toBeTruthy();
  });

  it("says so when switching fails and can be tried again", async () => {
    activateTripMock.mockRejectedValue(new Error("offline"));
    const { screen } = renderSwitch();

    fireEvent.press(screen.getByTestId("switch"));

    await waitFor(() =>
      expect(Toast.show).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "error",
          text1: i18n.t("switchBudgetFailed"),
        })
      )
    );
    expect(await screen.findByText("idle")).toBeTruthy();
  });

  it("does not start without a connection", () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const { screen } = renderSwitch({ isConnected: false });

    fireEvent.press(screen.getByTestId("switch"));

    expect(alert).toHaveBeenCalledWith(
      i18n.t("noConnection"),
      i18n.t("checkConnectionError")
    );
    expect(activateTripMock).not.toHaveBeenCalled();
    alert.mockRestore();
  });
});
