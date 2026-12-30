import * as React from "react";
import { Alert } from "react-native";
import { fireEvent, waitFor } from "@testing-library/react-native";

jest.mock("../../util/vexo-tracking", () => ({ trackEvent: jest.fn() }));

import SettingsToggles from "../../components/Settings/SettingsToggles";
import { i18n } from "../../i18n/i18n";
import { renderWithAppProviders } from "../fixtures/app-providers";

type Overrides = {
  settings?: Record<string, unknown>;
  updateSetting?: jest.Mock;
  multiTraveller?: boolean;
};

function renderToggles({
  settings = {},
  updateSetting = jest.fn(async () => true),
  multiTraveller = false,
}: Overrides = {}) {
  const screen = renderWithAppProviders(
    <SettingsToggles multiTraveller={multiTraveller} />,
    { wrapNavigation: false, settings: { settings, updateSetting } },
  );
  return { screen, updateSetting };
}

describe("SettingsToggles", () => {
  afterEach(() => jest.restoreAllMocks());

  it("tells VoiceOver the name, what it does and whether it is on", () => {
    const { screen } = renderToggles({
      settings: { askAiForGoodPrices: true },
    });

    const toggle = screen.getByRole("switch", {
      name: i18n.t("settingsAskAiForGoodPrices"),
      checked: true,
    });

    expect(toggle.props.accessibilityHint).toBe(i18n.t("settingsAskAiHint"));
  });

  it("switches a setting on with a tap anywhere on its row", () => {
    const { screen, updateSetting } = renderToggles({
      settings: { askAiForGoodPrices: false },
    });

    fireEvent.press(screen.getByText(i18n.t("settingsAskAiForGoodPrices")));

    expect(updateSetting).toHaveBeenCalledWith("askAiForGoodPrices", true);
  });

  it("shows number animations as on unless they are disabled", () => {
    const { screen, updateSetting } = renderToggles({
      settings: { disableNumberAnimations: false },
    });

    fireEvent.press(
      screen.getByRole("switch", {
        name: i18n.t("settingsAnimateNumbers"),
        checked: true,
      }),
    );

    expect(updateSetting).toHaveBeenCalledWith("disableNumberAnimations", true);
  });

  it("offers nomad icons only when there are other Travellers", () => {
    const name = i18n.t("settingsShowTravellerIcon");

    expect(renderToggles().screen.queryByRole("switch", { name })).toBeNull();
    expect(
      renderToggles({ multiTraveller: true }).screen.getByRole("switch", {
        name,
      }),
    ).toBeTruthy();
  });

  it("says so when a change could not be stored", async () => {
    const alert = jest
      .spyOn(Alert, "alert")
      .mockImplementation(() => undefined);
    const { screen } = renderToggles({
      updateSetting: jest.fn(async () => false),
    });

    fireEvent.press(screen.getByTestId("settings-toggle-showFlags"));

    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith(i18n.t("settingsSaveFailed")),
    );
  });
});
