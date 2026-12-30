import * as React from "react";
import { useContext, useEffect } from "react";
import { act, render, waitFor } from "@testing-library/react-native";

jest.mock("../../store/secure-storage", () => ({
  secureStoreGetItem: jest.fn(),
  secureStoreSetItem: jest.fn(),
}));

import {
  secureStoreGetItem,
  secureStoreSetItem,
} from "../../store/secure-storage";
import {
  SettingsContext,
  SettingsProvider,
  type SettingsContextType,
} from "../../store/settings-context";

describe("SettingsProvider", () => {
  it("fills missing askAiForGoodPrices from defaults when loading stored settings", async () => {
    jest.mocked(secureStoreGetItem).mockResolvedValue(
      JSON.stringify({
        showFlags: false,
        showWhoPaid: true,
        alwaysShowAdvanced: true,
        skipCategoryScreen: false,
        showInternetSpeed: true,
        hideSpecialExpenses: false,
        disableNumberAnimations: true,
        trafficLightBudgetColors: false,
      }),
    );

    let loadedSettings: ReturnType<
      typeof useContext<typeof SettingsContext>
    >["settings"] | undefined;

    function Probe() {
      const { settings } = useContext(SettingsContext);
      useEffect(() => {
        loadedSettings = settings;
      }, [settings]);
      return null;
    }

    render(
      <SettingsProvider>
        <Probe />
      </SettingsProvider>,
    );

    await waitFor(() => {
      expect(loadedSettings?.showFlags).toBe(false);
    });
    expect(loadedSettings?.askAiForGoodPrices).toBe(false);
    expect(loadedSettings?.alwaysShowAdvanced).toBe(true);
  });

  async function renderSettings() {
    jest.mocked(secureStoreGetItem).mockResolvedValue(null);
    const current = {} as { ctx: SettingsContextType };
    function Probe() {
      current.ctx = useContext(SettingsContext);
      return null;
    }
    render(
      <SettingsProvider>
        <Probe />
      </SettingsProvider>
    );
    await act(async () => undefined);
    return current;
  }

  const stored = () =>
    JSON.parse(jest.mocked(secureStoreSetItem).mock.lastCall?.[1] ?? "{}");

  it("keeps both of two changes made right after each other", async () => {
    jest.mocked(secureStoreSetItem).mockResolvedValue(undefined);
    const current = await renderSettings();

    await act(async () => {
      const { updateSetting } = current.ctx;
      await Promise.all([
        updateSetting("showFlags", false),
        updateSetting("skipCategoryScreen", true),
      ]);
    });

    const expected = { showFlags: false, skipCategoryScreen: true };
    expect(current.ctx.settings).toMatchObject(expected);
    expect(stored()).toMatchObject(expected);
  });

  it("takes a change back when it can't be stored", async () => {
    jest.mocked(secureStoreSetItem).mockRejectedValueOnce(new Error("full"));
    const current = await renderSettings();

    let isStored: boolean | undefined;
    await act(async () => {
      isStored = await current.ctx.updateSetting("showFlags", false);
    });

    expect(isStored).toBe(false);
    expect(current.ctx.settings.showFlags).toBe(true);
  });
});
