import * as React from "react";
import { Alert } from "react-native";
import { fireEvent, waitFor } from "@testing-library/react-native";

jest.mock("../../util/vexo-tracking", () => ({
  trackEvent: jest.fn(),
}));

jest.mock("../../util/http", () => ({
  fetchChangelog: jest.fn(async () => null),
}));

jest.mock("../../store/async-storage", () => ({
  asyncStoreSafeClear: jest.fn(async () => {}),
}));

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light" },
}));

import ProfileToolbar from "../../components/ManageProfile/ProfileToolbar";
import { TOUCH_TARGET } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";
import { renderWithAppProviders } from "../fixtures/app-providers";
import { asyncStoreSafeClear } from "../../store/async-storage";
import { LayoutContext } from "../../store/layout-context";
import { layoutFor } from "../../util/layout";
import { StyleSheet } from "react-native";

const profileToolbarProviders = {
  wrapNavigation: false,
  safeAreaInsets: { top: 44, left: 0, right: 0, bottom: 34 },
  auth: { uid: "u1", logout: jest.fn() },
  trip: { tripid: "t1", setCurrentTrip: jest.fn(async () => {}) },
  expenses: { setExpenses: jest.fn() },
  user: {
    userName: "Alice",
    freshlyCreated: false,
    hasNewChanges: false,
    setHasNewChanges: jest.fn(),
    setUserName: jest.fn(async () => {}),
    setTripHistory: jest.fn(),
  },
};

describe("Profile toolbar", () => {
  let alertSpy: jest.SpyInstance;

  afterEach(() => {
    alertSpy?.mockRestore();
  });

  function renderToolbar(
    user: Record<string, unknown> = {},
    window = { width: 390, height: 844 }
  ) {
    const navigation = { navigate: jest.fn() };
    const setHasNewChanges = jest.fn();
    const screen = renderWithAppProviders(
      <LayoutContext.Provider value={layoutFor(window)}>
        <ProfileToolbar
          navigation={navigation as any}
          setIsFetchingLogout={jest.fn()}
        />
      </LayoutContext.Provider>,
      {
        ...profileToolbarProviders,
        user: { ...profileToolbarProviders.user, setHasNewChanges, ...user },
      }
    );
    return { screen, navigation, setHasNewChanges };
  }

  it("keeps what's new, settings and sign out at hand, each with a spoken name", () => {
    const { screen } = renderToolbar();

    expect(
      screen.getAllByRole("button").map((button) => button.props.accessibilityLabel)
    ).toEqual([
      i18n.t("appChanges"),
      i18n.t("settingsTitle"),
      i18n.t("signoutBtn"),
    ]);
    expect(
      StyleSheet.flatten(
        screen.getByTestId("profile-toolbar-buttons").props.style
      )
    ).toMatchObject({ flexDirection: "row", alignItems: "center" });
  });

  it("gives every round button a full touch target", () => {
    const { screen } = renderToolbar();

    screen.getAllByRole("button").forEach((button) => {
      const rawStyle = button.props.style;
      const { width, height } = StyleSheet.flatten(
        typeof rawStyle === "function" ? rawStyle({ pressed: false }) : rawStyle
      ) as { width: number; height: number };
      const slop = button.props.hitSlop ?? 0;

      expect(width).toBe(height);
      expect(width + 2 * slop).toBeGreaterThanOrEqual(TOUCH_TARGET);
    });
  });

  it("opens What's new and takes the dot of unseen changes away", () => {
    const { screen, navigation, setHasNewChanges } = renderToolbar({
      hasNewChanges: true,
    });
    expect(screen.getByTestId("profile-toolbar-changelog-badge")).toBeTruthy();

    fireEvent.press(screen.getByTestId("profile-toolbar-changelog"));

    expect(navigation.navigate).toHaveBeenCalledWith("Changelog");
    expect(setHasNewChanges).toHaveBeenCalledWith(false);
  });

  it("shows no dot while there is nothing new", () => {
    const { screen } = renderToolbar({ hasNewChanges: false });

    expect(screen.queryByTestId("profile-toolbar-changelog-badge")).toBeNull();
  });

  it("opens the settings", () => {
    const { screen, navigation } = renderToolbar();

    fireEvent.press(screen.getByTestId("profile-toolbar-settings"));

    expect(navigation.navigate).toHaveBeenCalledWith("Settings");
  });

  it("leaves the settings to the sidebar where a desktop window has one, instead of offering them twice", () => {
    // a 13 inch iPad on its side
    const { screen } = renderToolbar({}, { width: 1376, height: 1032 });

    expect(
      screen.getAllByRole("button").map((button) => button.props.accessibilityLabel)
    ).toEqual([i18n.t("appChanges"), i18n.t("signoutBtn")]);
  });

  it("keeps the settings at hand on an iPad that shows the tab bar", () => {
    const { screen } = renderToolbar({}, { width: 1032, height: 1376 });

    expect(screen.getByTestId("profile-toolbar-settings")).toBeTruthy();
  });

  it("offers a freshly created account nothing but the way out", () => {
    const { screen } = renderToolbar({ freshlyCreated: true });

    expect(
      screen.getAllByRole("button").map((button) => button.props.accessibilityLabel)
    ).toEqual([i18n.t("signoutBtn")]);
  });

  it("asks about signing out and answers in the same words", () => {
    alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const { screen } = renderToolbar();

    fireEvent.press(screen.getByTestId("profile-toolbar-logout"));

    const [title, , buttons] = alertSpy.mock.calls[0];
    expect(title).toBe(i18n.t("signOutAlertMess"));
    expect(buttons?.map((button) => button.text)).toEqual([
      i18n.t("cancel"),
      i18n.t("signoutBtn"),
    ]);
    expect(title.toLowerCase()).toContain(
      i18n.t("signoutBtn").toLowerCase()
    );
  });

  it("signs the User out when they confirm logout", async () => {
    const logout = jest.fn();
    const setCurrentTrip = jest.fn(async () => {});
    const setExpenses = jest.fn();
    const setTripHistory = jest.fn();
    const setUserName = jest.fn(async () => {});
    const setIsFetchingLogout = jest.fn();
    alertSpy = jest
      .spyOn(Alert, "alert")
      .mockImplementation((_title, _message, buttons) => {
        const logoutButton = buttons?.find(
          (button) => button.style === "destructive"
        );
        logoutButton?.onPress?.();
      });

    const navigation = { navigate: jest.fn() };
    const screen = renderWithAppProviders(
      <ProfileToolbar
        navigation={navigation as any}
        setIsFetchingLogout={setIsFetchingLogout}
      />,
      {
        wrapNavigation: false,
        auth: { uid: "u1", logout },
        trip: { tripid: "t1", setCurrentTrip },
        expenses: { setExpenses },
        user: {
          userName: "Alice",
          hasNewChanges: false,
          setHasNewChanges: jest.fn(),
          setUserName,
          setTripHistory,
        },
      }
    );

    fireEvent.press(screen.getByTestId("profile-toolbar-logout"));

    await waitFor(() => {
      expect(logout).toHaveBeenCalledWith("t1");
    });
    expect(setCurrentTrip).toHaveBeenCalledWith("reset", null);
    expect(setExpenses).toHaveBeenCalledWith([]);
    expect(setTripHistory).toHaveBeenCalledWith([]);
    expect(setUserName).toHaveBeenCalledWith("");
    expect(asyncStoreSafeClear).toHaveBeenCalled();
    expect(setIsFetchingLogout).toHaveBeenCalledWith(true);
    expect(setIsFetchingLogout).toHaveBeenCalledWith(false);
  });

  it("does not sign the User out when they dismiss logout", () => {
    const logout = jest.fn();
    alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});

    const navigation = { navigate: jest.fn() };
    const screen = renderWithAppProviders(
      <ProfileToolbar
        navigation={navigation as any}
        setIsFetchingLogout={jest.fn()}
      />,
      {
        wrapNavigation: false,
        auth: { uid: "u1", logout },
        trip: { tripid: "t1", setCurrentTrip: jest.fn(async () => {}) },
        expenses: { setExpenses: jest.fn() },
        user: {
          userName: "Alice",
          hasNewChanges: false,
          setHasNewChanges: jest.fn(),
          setUserName: jest.fn(async () => {}),
          setTripHistory: jest.fn(),
        },
      }
    );

    fireEvent.press(screen.getByTestId("profile-toolbar-logout"));

    expect(alertSpy).toHaveBeenCalledWith(
      i18n.t("signOutAlertMess"),
      undefined,
      [
        expect.objectContaining({ text: i18n.t("cancel"), style: "cancel" }),
        expect.objectContaining({ style: "destructive" }),
      ]
    );
    expect(logout).not.toHaveBeenCalled();
  });
});
