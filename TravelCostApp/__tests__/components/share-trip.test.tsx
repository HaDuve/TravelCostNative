import * as React from "react";
import { Share } from "react-native";
import { fireEvent } from "@testing-library/react-native";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light" },
}));

import ShareTripButton from "../../components/ProfileOutput/ShareTrip";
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
