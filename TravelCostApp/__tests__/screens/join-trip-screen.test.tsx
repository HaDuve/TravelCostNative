import * as React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, waitFor } from "@testing-library/react-native";

import { i18n } from "../../i18n/i18n";
import { isPremiumMember } from "../../components/Premium/PremiumConstants";
import JoinTrip from "../../screens/JoinTrip";
import { activateTrip } from "../../util/activate-trip";
import {
  ensureTripMembership,
  getTravellers,
  hasPremiumTraveller,
  lookUpTripName,
  putTravelerInTrip,
  removeTripMembership,
  updateTripHistory,
} from "../../util/http";
import { VexoEvents } from "../../util/vexo-constants";
import { trackEvent } from "../../util/vexo-tracking";
import { renderWithAppProviders } from "../fixtures/app-providers";

jest.mock("../../util/activate-trip", () => ({ activateTrip: jest.fn() }));
jest.mock("../../util/error", () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock("../../components/Premium/PremiumConstants", () => ({
  isPremiumMember: jest.fn(async () => false),
}));
jest.mock("../../util/http", () => ({
  deleteTrip: jest.fn(),
  ensureTripMembership: jest.fn(),
  getTravellers: jest.fn(),
  hasPremiumTraveller: jest.fn(async () => false),
  lookUpTripName: jest.fn(),
  putTravelerInTrip: jest.fn(),
  removeTripMembership: jest.fn(),
  storeTripHistory: jest.fn(),
  updateTrip: jest.fn(),
  updateTripHistory: jest.fn(),
}));
jest.mock("../../util/vexo-tracking", () => ({ trackEvent: jest.fn() }));
jest.mock("react-native-toast-message", () => ({
  __esModule: true,
  default: { show: jest.fn() },
}));
jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light" },
}));
jest.mock("../../store/mmkv", () => ({
  MMKV_KEYS: {},
  setMMKVObject: jest.fn(),
}));
jest.mock("../../store/secure-storage", () => ({
  secureStoreGetItem: jest.fn(),
  secureStoreSetItem: jest.fn(),
}));

const CODE = "-Nabcdefghij12345678";

function renderJoin({
  params = {} as { id?: string },
  isConnected = true,
} = {}) {
  const navigation = {
    goBack: jest.fn(),
    navigate: jest.fn(),
    popTo: jest.fn(),
  };
  const setTripHistory = jest.fn();
  const screen = renderWithAppProviders(
    <JoinTrip navigation={navigation} route={{ params }} />,
    {
      auth: { uid: "u1" },
      trip: { tripid: "t1", getcurrentTrip: () => ({ tripid: "t1" }) },
      user: {
        userName: "Alice",
        tripHistory: ["t1"],
        setTripHistory,
        loadCatListFromAsyncInCtx: jest.fn(async () => {}),
      },
      expenses: { expenses: [], setExpenses: jest.fn() },
      network: { isConnected },
    }
  );
  return { screen, navigation, setTripHistory };
}

describe("JoinTrip", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(lookUpTripName).mockResolvedValue("Japan 2027");
    jest.mocked(ensureTripMembership).mockResolvedValue(true);
    jest
      .mocked(getTravellers)
      .mockResolvedValue([{ uid: "u2", userName: "Mai" }]);
    jest.mocked(activateTrip).mockResolvedValue({ tripid: CODE, tripData: {} });
  });

  it("joins the budget from a pasted invite", async () => {
    const { screen, navigation, setTripHistory } = renderJoin();

    fireEvent.changeText(
      screen.getByTestId("join-trip-invite"),
      i18n.t("inviteMessage", { link: "https://example.com", code: CODE })
    );
    fireEvent.press(screen.getByTestId("join-trip-find"));
    expect(await screen.findByText("Japan 2027")).toBeTruthy();
    expect(ensureTripMembership).not.toHaveBeenCalled();

    fireEvent.press(screen.getByTestId("join-trip-confirm"));
    await waitFor(() =>
      expect(navigation.popTo).toHaveBeenCalledWith("Home", {
        screen: "RecentExpenses",
      })
    );
    expect(lookUpTripName).toHaveBeenCalledWith(CODE);
    expect(updateTripHistory).toHaveBeenCalledWith("u1", CODE);
    expect(setTripHistory).toHaveBeenCalledWith(["t1", CODE]);
    expect(putTravelerInTrip).toHaveBeenCalledWith(CODE, {
      uid: "u1",
      userName: "Alice",
    });
    expect(activateTrip).toHaveBeenCalledTimes(1);
    expect(trackEvent).toHaveBeenCalledWith(
      VexoEvents.TRIP_JOINED,
      expect.anything()
    );
  });

  it("shows the budget right away when opened from a join link", async () => {
    const { screen } = renderJoin({ params: { id: CODE } });

    expect(await screen.findByText("Japan 2027")).toBeTruthy();
    expect(screen.getByTestId("join-trip-confirm")).toBeTruthy();
  });

  it("says what is wrong with an invite it cannot use", async () => {
    const { screen } = renderJoin();
    const find = (text: string) => {
      fireEvent.changeText(screen.getByTestId("join-trip-invite"), text);
      fireEvent.press(screen.getByTestId("join-trip-find"));
    };

    find("hello there");
    expect(screen.getByText(i18n.t("joinInviteInvalid"))).toBeTruthy();
    expect(lookUpTripName).not.toHaveBeenCalled();

    jest.mocked(lookUpTripName).mockResolvedValueOnce(null);
    find(CODE);
    expect(await screen.findByText(i18n.t("joinInviteNotFound"))).toBeTruthy();

    jest.mocked(lookUpTripName).mockRejectedValueOnce(new Error("timeout"));
    find(CODE);
    expect(
      await screen.findByText(i18n.t("checkConnectionError"))
    ).toBeTruthy();
  });

  it("puts what is wrong with the invite at the invite, and marks the field", async () => {
    const { screen } = renderJoin();
    const fieldBorder = () =>
      StyleSheet.flatten(screen.getByTestId("join-trip-invite").props.style)
        .borderColor;
    const calmBorder = fieldBorder();

    fireEvent.changeText(screen.getByTestId("join-trip-invite"), "hello there");
    fireEvent.press(screen.getByTestId("join-trip-find"));

    expect(screen.getByTestId("join-trip-invite-error").props.children).toBe(
      i18n.t("joinInviteInvalid")
    );
    expect(screen.queryByTestId("join-trip-error")).toBeNull();
    expect(fieldBorder()).not.toBe(calmBorder);

    // typing on takes the mark and the message away
    fireEvent.changeText(screen.getByTestId("join-trip-invite"), CODE);

    expect(screen.queryByTestId("join-trip-invite-error")).toBeNull();
    expect(fieldBorder()).toBe(calmBorder);
  });

  it("keeps what is not about the invite above the button", async () => {
    const { screen } = renderJoin();
    jest.mocked(lookUpTripName).mockRejectedValueOnce(new Error("timeout"));

    fireEvent.changeText(screen.getByTestId("join-trip-invite"), CODE);
    fireEvent.press(screen.getByTestId("join-trip-find"));

    expect(
      (await screen.findByTestId("join-trip-error")).props.children
    ).toBe(i18n.t("checkConnectionError"));
    expect(screen.queryByTestId("join-trip-invite-error")).toBeNull();
  });

  it("stays on the budget when joining fails, so it can be tried again", async () => {
    jest.mocked(ensureTripMembership).mockResolvedValueOnce(false);
    const { screen, navigation } = renderJoin({ params: { id: CODE } });

    fireEvent.press(await screen.findByTestId("join-trip-confirm"));
    expect(await screen.findByText(i18n.t("joinFailed"))).toBeTruthy();
    expect(navigation.popTo).not.toHaveBeenCalled();
    expect(trackEvent).not.toHaveBeenCalled();

    fireEvent.press(screen.getByTestId("join-trip-confirm"));
    await waitFor(() => expect(navigation.popTo).toHaveBeenCalled());
  });

  describe("a budget with 4 nomads", () => {
    const four = ["u2", "u3", "u4", "u5"].map((uid) => ({
      uid,
      userName: uid,
    }));
    const join = async () => {
      const rendered = renderJoin({ params: { id: CODE } });
      fireEvent.press(
        await rendered.screen.findByTestId("join-trip-confirm")
      );
      return rendered;
    };
    beforeEach(() => jest.mocked(getTravellers).mockResolvedValue(four));

    it("takes nobody else for free, and leaves nothing behind", async () => {
      const { screen, navigation, setTripHistory } = await join();

      expect(await screen.findByText(i18n.t("joinFull"))).toBeTruthy();
      expect(screen.getByTestId("free-limit-nomad_limit")).toBeTruthy();
      expect(removeTripMembership).toHaveBeenCalledWith(CODE, "u1");
      expect(updateTripHistory).not.toHaveBeenCalled();
      expect(setTripHistory).not.toHaveBeenCalled();
      expect(putTravelerInTrip).not.toHaveBeenCalled();
      expect(navigation.popTo).not.toHaveBeenCalled();

      // Someone in it got Premium in the meantime.
      jest.mocked(hasPremiumTraveller).mockResolvedValueOnce(true);
      fireEvent.press(screen.getByTestId("join-trip-confirm"));
      await waitFor(() => expect(navigation.popTo).toHaveBeenCalled());
      expect(putTravelerInTrip).toHaveBeenCalledTimes(1);
    });

    it("lets someone with Premium in", async () => {
      jest.mocked(isPremiumMember).mockResolvedValueOnce(true);
      const { navigation } = await join();
      await waitFor(() => expect(navigation.popTo).toHaveBeenCalled());
    });

    it("lets someone back in who is already on the list", async () => {
      jest
        .mocked(getTravellers)
        .mockResolvedValue([...four, { uid: "u1", userName: "Alice" }]);
      const { navigation } = await join();
      await waitFor(() => expect(navigation.popTo).toHaveBeenCalled());
      expect(putTravelerInTrip).not.toHaveBeenCalled();
    });
  });

  it("can be closed without a connection", () => {
    const { screen, navigation } = renderJoin({ isConnected: false });

    fireEvent.press(screen.getByTestId("join-trip-close"));
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });
});
