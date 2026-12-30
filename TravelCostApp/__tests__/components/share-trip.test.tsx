import * as React from "react";
import { Share } from "react-native";
import { fireEvent } from "@testing-library/react-native";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light" },
}));

jest.mock("../../components/Premium/PremiumConstants", () => ({
  isPremiumMember: jest.fn(async () => false),
}));
jest.mock("../../util/http", () => ({
  hasPremiumTraveller: jest.fn(async () => false),
}));

import { isPremiumMember } from "../../components/Premium/PremiumConstants";
import ShareTripButton, {
  inviteNomads,
} from "../../components/ProfileOutput/ShareTrip";
import { hasPremiumTraveller } from "../../util/http";
import { renderWithAppProviders } from "../fixtures/app-providers";
import { i18n } from "../../i18n/i18n";
import { parseInviteTripId } from "../../util/trip-invite";

describe("ShareTrip invite action row", () => {
  it("shows the budget invite description once, not again as the row hint", () => {
    const navigation = { goBack: jest.fn() };
    const route = { params: { tripId: "t1" } };
    const description = i18n.t("shareTripDescription");

    const screen = renderWithAppProviders(
      <ShareTripButton navigation={navigation as any} route={route as any} />
    );

    expect(screen.getAllByText(description)).toHaveLength(1);
    expect(screen.getByTestId("share-trip-invite")).toBeTruthy();
  });

  it.each(["en", "de", "fr", "ru"])(
    "sends an invite in %s that the Join screen can read",
    async (locale) => {
      const previousLocale = i18n.locale;
      i18n.locale = locale;
      const share = jest
        .spyOn(Share, "share")
        .mockResolvedValue({ action: "sharedAction" });
      const tripId = "-NabcDEF_ghij1234-_x";

      const screen = renderWithAppProviders(
        <ShareTripButton
          navigation={{ goBack: jest.fn() } as any}
          route={{ params: { tripId } } as any}
        />
      );
      fireEvent.press(screen.getByTestId("share-trip-invite"));

      const { message } = share.mock.calls[0][0] as { message: string };
      expect(parseInviteTripId(message)).toBe(tripId);
      expect(message).toContain("https://apps.apple.com/app/id6446042796");

      share.mockRestore();
      i18n.locale = previousLocale;
    }
  );
});

describe("inviting into a budget with 4 nomads", () => {
  const four = ["u1", "u2", "u3", "u4"].map((uid) => ({ uid, userName: uid }));
  const invite = async (travellers = four) => {
    const navigation = { navigate: jest.fn() };
    const share = jest
      .spyOn(Share, "share")
      .mockResolvedValue({ action: "sharedAction" });
    await inviteNomads(navigation, "t1", travellers);
    const isShared = share.mock.calls.length > 0;
    share.mockRestore();
    return { navigation, isShared };
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(isPremiumMember).mockResolvedValue(false);
    jest.mocked(hasPremiumTraveller).mockResolvedValue(false);
  });

  it("opens the Premium page when nobody in it has Premium", async () => {
    const { navigation, isShared } = await invite();
    expect(isShared).toBe(false);
    expect(navigation.navigate).toHaveBeenCalledWith("Paywall", {
      source: "nomad_limit",
    });
  });

  it("invites with fewer nomads, with Premium, or with a Premium nomad in it", async () => {
    expect((await invite(four.slice(1))).isShared).toBe(true);
    expect(hasPremiumTraveller).not.toHaveBeenCalled();

    jest.mocked(hasPremiumTraveller).mockResolvedValue(true);
    expect((await invite()).isShared).toBe(true);

    jest.mocked(hasPremiumTraveller).mockResolvedValue(false);
    jest.mocked(isPremiumMember).mockResolvedValue(true);
    expect((await invite()).isShared).toBe(true);
  });

  it("invites when nobody can say, because joining checks again", async () => {
    jest.mocked(hasPremiumTraveller).mockRejectedValue(new Error("offline"));
    expect((await invite()).isShared).toBe(true);
  });
});
