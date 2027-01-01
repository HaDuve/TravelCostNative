import * as React from "react";
import { Alert } from "react-native";
import { act, fireEvent } from "@testing-library/react-native";

import SyncAllDataRow from "../../components/Settings/SyncAllDataRow";
import { i18n } from "../../i18n/i18n";
import { activateTrip } from "../../util/activate-trip";
import { getOfflineQueue, sendOfflineQueue } from "../../util/offline-queue";
import { expireDailyTripCopies } from "../../util/trip";
import { renderWithAppProviders } from "../fixtures/app-providers";
import { makeExpense } from "../fixtures/expense";

jest.mock("../../util/activate-trip", () => ({ activateTrip: jest.fn() }));
jest.mock("../../util/http", () => ({}));
jest.mock("../../util/offline-queue", () => ({
  getOfflineQueue: jest.fn(() => []),
  sendOfflineQueue: jest.fn(async () => undefined),
}));
jest.mock("../../util/trip", () => ({ expireDailyTripCopies: jest.fn() }));
jest.mock("../../util/error", () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock("../../util/vexo-tracking", () => ({ trackEvent: jest.fn() }));
jest.mock("../../store/mmkv", () => ({
  MMKV_KEYS: {},
  setMMKVObject: jest.fn(),
}));
jest.mock("../../store/secure-storage", () => ({
  secureStoreGetItem: jest.fn(),
  secureStoreSetItem: jest.fn(),
}));

const activateTripMock = jest.mocked(activateTrip);
const downloaded = [makeExpense({ id: "server" })];

function renderRow({ isConnected = true } = {}) {
  const spies = {
    setExpenses: jest.fn(),
    mergeExpenses: jest.fn(),
    loadCatListFromAsyncInCtx: jest.fn(async () => undefined),
    updateTripHistory: jest.fn(async () => undefined),
  };
  const screen = renderWithAppProviders(<SyncAllDataRow />, {
    trip: { tripid: "t1", getcurrentTrip: () => ({ tripid: "t1" }) },
    user: {
      tripHistory: ["t1", "t2"],
      loadCatListFromAsyncInCtx: spies.loadCatListFromAsyncInCtx,
      updateTripHistory: spies.updateTripHistory,
    },
    expenses: {
      expenses: [],
      setExpenses: spies.setExpenses,
      mergeExpenses: spies.mergeExpenses,
    },
    network: { isConnected },
  });
  return { screen, ...spies };
}

const press = (screen: ReturnType<typeof renderRow>["screen"]) =>
  fireEvent.press(screen.getByTestId("settings-sync-all-data"));

describe("Synchronize all data", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(getOfflineQueue).mockReturnValue([]);
    activateTripMock.mockImplementation(async (tripid, deps) => {
      deps.setExpenses(downloaded);
      deps.setExpensesCache(downloaded);
      return { tripid, tripData: {} as never };
    });
  });

  it("sends offline changes first, then downloads everything", async () => {
    const row = renderRow();
    await act(async () => press(row.screen));

    expect(
      jest.mocked(sendOfflineQueue).mock.invocationCallOrder[0]
    ).toBeLessThan(activateTripMock.mock.invocationCallOrder[0]);
    expect(activateTripMock).toHaveBeenCalledWith("t1", expect.anything());
    expect(row.setExpenses).toHaveBeenCalledWith(downloaded);
    expect(row.loadCatListFromAsyncInCtx).toHaveBeenCalledWith("t1");
    expect(expireDailyTripCopies).toHaveBeenCalledWith(["t1", "t2"]);
    expect(row.updateTripHistory).toHaveBeenCalled();
    expect(row.screen.getByText(i18n.t("syncAllDataDone"))).toBeTruthy();
  });

  it("keeps Expenses that could not be sent yet", async () => {
    jest.mocked(getOfflineQueue).mockReturnValue([{ type: "add" }]);
    const row = renderRow();
    await act(async () => press(row.screen));

    expect(row.setExpenses).not.toHaveBeenCalled();
    expect(row.mergeExpenses).toHaveBeenCalledWith(downloaded);
    expect(row.screen.getByText(i18n.t("syncAllDataUnsent"))).toBeTruthy();
  });

  it("runs once on a double tap and shows that it is running", async () => {
    let finish: () => void = () => undefined;
    activateTripMock.mockReturnValue(
      new Promise((resolve) => {
        finish = () => resolve({ tripid: "t1", tripData: {} as never });
      })
    );
    const { screen } = renderRow();
    await act(async () => {
      press(screen);
      press(screen);
    });
    expect(screen.getByText(i18n.t("syncAllDataRunning"))).toBeTruthy();
    await act(async () => finish());

    expect(activateTripMock).toHaveBeenCalledTimes(1);
  });

  it("shows one hint at a time, and keeps room for the longest of them", async () => {
    const { screen } = renderRow();
    const hints = [
      "syncAllDataHint",
      "syncAllDataRunning",
      "syncAllDataDone",
      "syncAllDataUnsent",
      "syncAllDataFailed",
    ].map((key) => i18n.t(key));
    const shown = () => hints.filter((hint) => screen.queryByText(hint));
    const roomKept = () =>
      screen
        .getAllByTestId("settings-sync-all-data-hint-room", {
          includeHiddenElements: true,
        })
        .map((ghost) => ghost.props.children);

    expect(shown()).toEqual([i18n.t("syncAllDataHint")]);
    expect(roomKept()).toEqual(hints.slice(1));

    await act(async () => press(screen));

    expect(shown()).toEqual([i18n.t("syncAllDataDone")]);
    expect(roomKept()).toHaveLength(hints.length - 1);
    expect(roomKept()).not.toContain(i18n.t("syncAllDataDone"));
  });

  it("says so when it fails and can be tried again", async () => {
    activateTripMock.mockRejectedValueOnce(new Error("timeout"));
    const { screen } = renderRow();
    await act(async () => press(screen));
    expect(screen.getByText(i18n.t("syncAllDataFailed"))).toBeTruthy();

    await act(async () => press(screen));
    expect(screen.getByText(i18n.t("syncAllDataDone"))).toBeTruthy();
  });

  it("does not start without a connection", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const { screen } = renderRow({ isConnected: false });
    await act(async () => press(screen));

    expect(alert).toHaveBeenCalledWith(
      i18n.t("noConnection"),
      i18n.t("checkConnectionError")
    );
    expect(activateTripMock).not.toHaveBeenCalled();
    alert.mockRestore();
  });
});
