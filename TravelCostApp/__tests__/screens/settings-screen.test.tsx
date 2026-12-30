import * as React from "react";
import { Alert, Linking } from "react-native";
import { act, fireEvent, waitFor } from "@testing-library/react-native";

const mockNavigate = jest.fn();
jest.mock("@react-navigation/native", () => {
  const React = require("react");
  return {
    ...jest.requireActual("@react-navigation/native"),
    useNavigation: () => ({ navigate: mockNavigate }),
    useFocusEffect: (callback: () => void | (() => void)) =>
      React.useEffect(callback, [callback]),
  };
});
jest.mock("react-native-purchases", () => ({
  __esModule: true,
  default: { restorePurchases: jest.fn() },
}));
jest.mock("react-native-toast-message", () => ({
  __esModule: true,
  default: { show: jest.fn() },
}));
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: { version: "1.3.007" } },
}));
jest.mock("../../components/Settings/DevContent", () => () => null);
jest.mock("../../components/Settings/SyncAllDataRow", () => () => null);
jest.mock("../../util/vexo-tracking", () => ({ trackEvent: jest.fn() }));
jest.mock("../../util/error", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("../../util/auth", () => ({ deleteAccount: jest.fn() }));
jest.mock("../../util/currencyExchange", () => ({ getRate: jest.fn() }));
jest.mock("../../util/easUpdateInfo", () => ({ getEasUpdateInfo: jest.fn() }));
jest.mock("../../store/async-storage", () => ({
  asyncStoreSafeClear: jest.fn(async () => undefined),
}));
jest.mock("../../store/secure-storage", () => ({
  secureStoreGetItem: jest.fn(async () => "nomad@example.com"),
}));
let mockLastUpdate = "";
jest.mock("../../store/mmkv", () => ({
  ...jest.requireActual("../../store/mmkv-keys"),
  getMMKVString: () => mockLastUpdate,
  getMMKVObject: () => null,
  setMMKVObject: jest.fn(),
}));
const mockOta = {
  updateReady: false,
  isCritical: false,
  requestCheckAndFetch: jest.fn(),
  applyReload: jest.fn(),
};
jest.mock("../../store/critical-ota-context", () => ({
  useCriticalOta: () => mockOta,
}));

import Purchases from "react-native-purchases";
import Toast from "react-native-toast-message";

import { PRIVACY_POLICY_URL } from "../../constants/links";
import { i18n } from "../../i18n/i18n";
import SettingsScreen from "../../screens/SettingsScreen";
import { asyncStoreSafeClear } from "../../store/async-storage";
import { deleteAccount } from "../../util/auth";
import { getRate } from "../../util/currencyExchange";
import { toDateTimeLabel } from "../../util/dateTime";
import { getEasUpdateInfo } from "../../util/easUpdateInfo";
import {
  type AppProviderOverrides,
  renderWithAppProviders,
} from "../fixtures/app-providers";

const YESTERDAY = "2026-12-29T09:00:00.000Z";
const TODAY = "2026-12-30T09:00:00.000Z";
const NO_UPDATE = {
  updatesEnabled: true,
  runningUpdateId: "running",
  runningUpdateCreatedAt: YESTERDAY,
  newerUpdateId: null,
  newerUpdateCreatedAt: null,
  newerUpdateAvailable: false,
};

const logout = jest.fn();
const goBack = jest.fn();
let alert: jest.SpyInstance;

async function renderSettings(overrides: AppProviderOverrides = {}) {
  const screen = renderWithAppProviders(
    <SettingsScreen navigation={{ goBack }} />,
    {
      wrapNavigation: false,
      auth: { logout },
      network: { isConnected: true, strongConnection: true },
      expenses: { setExpenses: jest.fn() },
      ...overrides,
      trip: { setCurrentTrip: jest.fn(async () => undefined) },
      user: {
        lastCurrency: "VND",
        isPremium: false,
        checkPremium: jest.fn(async () => false),
        setTripHistory: jest.fn(),
        setUserName: jest.fn(async () => undefined),
        ...overrides.user,
      },
    },
  );
  await act(async () => undefined);
  return screen;
}

type Screen = Awaited<ReturnType<typeof renderSettings>>;

async function press(screen: Screen, testID: string) {
  await act(async () => {
    fireEvent.press(screen.getByTestId(testID));
  });
}

/** Presses the red button of the confirmation that is open. */
async function confirmAlert() {
  const buttons = alert.mock.lastCall[2];
  await act(async () => {
    await buttons.find((b: any) => b.style === "destructive").onPress();
  });
}

describe("SettingsScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    mockLastUpdate = YESTERDAY;
    mockOta.updateReady = false;
    mockOta.isCritical = false;
    jest.mocked(getRate).mockResolvedValue(27500);
    jest.mocked(getEasUpdateInfo).mockResolvedValue(NO_UPDATE);
  });

  it("closes with the X", async () => {
    const screen = await renderSettings();

    await press(screen, "settings-close");

    expect(goBack).toHaveBeenCalled();
  });

  it("opens About me", async () => {
    const screen = await renderSettings();

    await press(screen, "settings-about-me");

    expect(mockNavigate).toHaveBeenCalledWith("AboutMe");
  });

  describe("exchange rate", () => {
    it("shows the rate and its age", async () => {
      const screen = await renderSettings();

      expect(screen.getByText("€1 = ₫27,500")).toBeTruthy();
      expect(
        screen.getAllByText(
          i18n.t("settingsUpdatedAt", { date: toDateTimeLabel(YESTERDAY) }),
        ).length,
      ).toBeGreaterThan(0);
    });

    it("is left out while every Expense is in the Trip currency", async () => {
      const screen = await renderSettings({ user: { lastCurrency: "EUR" } });

      expect(screen.queryByTestId("settings-rate")).toBeNull();
    });

    it("gets a new rate for Premium and stays on the screen", async () => {
      const screen = await renderSettings({ user: { isPremium: true } });
      jest.mocked(getRate).mockImplementation(async () => {
        mockLastUpdate = TODAY;
        return 27600;
      });

      await press(screen, "settings-rate-refresh");

      expect(getRate).toHaveBeenLastCalledWith("EUR", "VND", true);
      expect(screen.getByText("€1 = ₫27,600")).toBeTruthy();
      expect(goBack).not.toHaveBeenCalled();
    });

    it("says so when no new rate came back", async () => {
      const screen = await renderSettings({ user: { isPremium: true } });

      await press(screen, "settings-rate-refresh");

      expect(screen.getByText(i18n.t("settingsRateFailed"))).toBeTruthy();
      expect(screen.getByText("€1 = ₫27,500")).toBeTruthy();
    });

    it("names Premium on the row before it opens the paywall", async () => {
      const screen = await renderSettings();

      expect(
        screen.getByText(i18n.t("settingsRateRefreshPremium")),
      ).toBeTruthy();
      await press(screen, "settings-rate-refresh");
      await press(screen, "settings-rate-refresh");

      expect(mockNavigate).toHaveBeenCalledTimes(2);
      expect(mockNavigate).toHaveBeenCalledWith("Paywall", expect.anything());
    });

    it("lets everyone fetch a rate when there is none at all", async () => {
      jest.mocked(getRate).mockResolvedValue(-1);
      const screen = await renderSettings();
      expect(screen.getByText(i18n.t("settingsRateUnavailable"))).toBeTruthy();
      jest.mocked(getRate).mockImplementation(async () => {
        mockLastUpdate = TODAY;
        return 27500;
      });

      await press(screen, "settings-rate-refresh");

      expect(mockNavigate).not.toHaveBeenCalled();
      expect(screen.getByText("€1 = ₫27,500")).toBeTruthy();
    });
  });

  describe("Premium", () => {
    it("opens the paywall", async () => {
      const screen = await renderSettings();

      await press(screen, "settings-premium-buy");

      expect(mockNavigate).toHaveBeenCalledWith("Paywall", expect.anything());
    });

    it("explains why the paywall can't open offline", async () => {
      const screen = await renderSettings({ network: { isConnected: false } });

      await press(screen, "settings-premium-buy");

      expect(mockNavigate).not.toHaveBeenCalled();
      expect(alert).toHaveBeenCalledWith(
        i18n.t("noConnection"),
        i18n.t("checkConnectionError"),
      );
    });

    it("shows members their status instead of buying and restoring", async () => {
      const screen = await renderSettings({ user: { isPremium: true } });

      expect(screen.queryByTestId("settings-premium-buy")).toBeNull();
      expect(screen.queryByTestId("settings-premium-restore")).toBeNull();
      await press(screen, "settings-premium-status");

      expect(mockNavigate).toHaveBeenCalledWith("Customer");
    });

    it.each([
      [
        "a purchase",
        { active: { Premium: { isActive: true } } },
        "restoreDone",
      ],
      ["no purchase", { active: {}, all: {} }, "restoreNothing"],
    ])("restores %s and says so", async (_name, entitlements, messageKey) => {
      jest
        .mocked(Purchases.restorePurchases)
        .mockResolvedValue({ entitlements } as never);
      const screen = await renderSettings();

      await press(screen, "settings-premium-restore");

      expect(screen.getByText(i18n.t(messageKey))).toBeTruthy();
      expect(goBack).not.toHaveBeenCalled();
    });

    it("tells a failed restore apart from a closed Apple sign-in", async () => {
      const screen = await renderSettings();

      jest
        .mocked(Purchases.restorePurchases)
        .mockRejectedValueOnce({ userCancelled: true });
      await press(screen, "settings-premium-restore");
      expect(screen.queryByTestId("settings-premium-message")).toBeNull();

      jest
        .mocked(Purchases.restorePurchases)
        .mockRejectedValueOnce(new Error("offline"));
      await press(screen, "settings-premium-restore");
      expect(screen.getByText(i18n.t("restoreFailed"))).toBeTruthy();
    });
  });

  describe("deleting the account", () => {
    it("asks first, and names what is lost", async () => {
      const screen = await renderSettings();
      expect(screen.getByText("nomad@example.com")).toBeTruthy();

      await press(screen, "settings-delete-account");

      expect(alert).toHaveBeenCalledWith(
        i18n.t("deleteAccountTitle"),
        i18n.t("deleteAccountText"),
        expect.anything(),
      );
      expect(deleteAccount).not.toHaveBeenCalled();
    });

    it("warns members that the subscription keeps running", async () => {
      const screen = await renderSettings({ user: { isPremium: true } });

      await press(screen, "settings-delete-account");

      expect(alert.mock.lastCall[1]).toContain(i18n.t("deleteAccountPremium"));
    });

    it("signs out and clears the device once the account is gone", async () => {
      jest.mocked(deleteAccount).mockResolvedValue("deleted");
      const screen = await renderSettings();

      await press(screen, "settings-delete-account");
      await confirmAlert();

      expect(asyncStoreSafeClear).toHaveBeenCalled();
      expect(logout).toHaveBeenCalledWith("t1");
      expect(Toast.show).toHaveBeenCalledWith(
        expect.objectContaining({ text1: i18n.t("toastAccDeleted") }),
      );
    });

    it.each([
      ["failed", "deleteAccountFailed"],
      ["loginAgain", "deleteAccountLoginAgain"],
    ] as const)("stays signed in when it %s", async (result, messageKey) => {
      jest.mocked(deleteAccount).mockResolvedValue(result);
      const screen = await renderSettings();

      await press(screen, "settings-delete-account");
      await confirmAlert();

      expect(screen.getByText(i18n.t(messageKey))).toBeTruthy();
      expect(logout).not.toHaveBeenCalled();
    });

    it("does not ask while offline", async () => {
      const screen = await renderSettings({ network: { isConnected: false } });

      await press(screen, "settings-delete-account");

      expect(alert).toHaveBeenCalledWith(
        i18n.t("noConnection"),
        i18n.t("checkConnectionError"),
      );
    });
  });

  describe("about", () => {
    it("shows the version number and no update when there is none", async () => {
      const screen = await renderSettings();

      expect(screen.getByText("1.3.007")).toBeTruthy();
      expect(screen.queryByTestId("settings-apply-update")).toBeNull();
    });

    it("restarts into an update that is already loaded", async () => {
      mockOta.updateReady = true;
      const screen = await renderSettings();

      await press(screen, "settings-apply-update");

      expect(mockOta.requestCheckAndFetch).not.toHaveBeenCalled();
      expect(mockOta.applyReload).toHaveBeenCalled();
    });

    it("loads a newer update first, then restarts", async () => {
      jest
        .mocked(getEasUpdateInfo)
        .mockResolvedValue({ ...NO_UPDATE, newerUpdateAvailable: true });
      mockOta.requestCheckAndFetch.mockResolvedValue({ updateReady: true });
      const screen = await renderSettings();

      await press(screen, "settings-apply-update");

      await waitFor(() => expect(mockOta.applyReload).toHaveBeenCalled());
    });

    it("also restarts into a critical update whose own restart failed", async () => {
      mockOta.updateReady = true;
      mockOta.isCritical = true;
      const screen = await renderSettings();

      await press(screen, "settings-apply-update");

      expect(mockOta.applyReload).toHaveBeenCalled();
    });

    it("says so when the update could not be applied", async () => {
      mockOta.updateReady = true;
      mockOta.applyReload.mockRejectedValueOnce(new Error("no"));
      const screen = await renderSettings();

      await press(screen, "settings-apply-update");

      expect(screen.getByText(i18n.t("settingsApplyUpdateError"))).toBeTruthy();
    });

    it("opens the privacy policy", async () => {
      const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
      const screen = await renderSettings();

      await press(screen, "settings-privacy-policy");

      expect(open).toHaveBeenCalledWith(PRIVACY_POLICY_URL);
    });
  });
});
