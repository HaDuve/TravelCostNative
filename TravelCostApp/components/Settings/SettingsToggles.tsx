import React, { useContext } from "react";
import { Alert } from "react-native";
import PropTypes from "prop-types";

import { i18n } from "../../i18n/i18n";
import { useLayoutProfile } from "../../store/layout-context";
import { SettingsContext, type Settings } from "../../store/settings-context";
import { VexoEvents, type VexoEventName } from "../../util/vexo-constants";
import { trackEvent } from "../../util/vexo-tracking";
import SettingsSwitch from "../UI/SettingsSwitch";
import SettingsGroup from "./SettingsGroup";

type Toggle = {
  setting: keyof Settings;
  labelKey: string;
  hintKey?: string;
  event: VexoEventName;
  /** The switch says the opposite of the stored setting. */
  isInverted?: boolean;
  onlyWithOthers?: boolean;
};

type ToggleGroup = { titleKey: string; toggles: Toggle[] };

export const TOGGLE_GROUPS: ToggleGroup[] = [
  {
    titleKey: "settingsGroupAdding",
    toggles: [
      {
        setting: "skipCategoryScreen",
        labelKey: "settingsSkipCat",
        hintKey: "settingsSkipCatHint",
        event: VexoEvents.SKIP_CATEGORY_SCREEN_TOGGLE_CHANGED,
      },
      {
        setting: "alwaysShowAdvanced",
        labelKey: "settingsShowAdvanced",
        hintKey: "settingsShowAdvancedHint",
        event: VexoEvents.ALWAYS_SHOW_ADVANCED_TOGGLE_CHANGED,
      },
      {
        setting: "askAiForGoodPrices",
        labelKey: "settingsAskAiForGoodPrices",
        hintKey: "settingsAskAiHint",
        event: VexoEvents.ASK_AI_FOR_GOOD_PRICES_TOGGLE_CHANGED,
      },
    ],
  },
  {
    titleKey: "settingsGroupList",
    toggles: [
      {
        setting: "showFlags",
        labelKey: "settingsShowFlags",
        event: VexoEvents.SHOW_FLAGS_TOGGLE_CHANGED,
      },
      {
        setting: "showWhoPaid",
        labelKey: "settingsShowTravellerIcon",
        hintKey: "settingsTravellerIconHint",
        event: VexoEvents.SHOW_WHO_PAID_TOGGLE_CHANGED,
        onlyWithOthers: true,
      },
      {
        setting: "showInternetSpeed",
        labelKey: "settingsShowInternetSpeed",
        hintKey: "settingsInternetSpeedHint",
        event: VexoEvents.SHOW_INTERNET_SPEED_TOGGLE_CHANGED,
      },
    ],
  },
  {
    titleKey: "settingsGroupBudget",
    toggles: [
      {
        setting: "trafficLightBudgetColors",
        labelKey: "settingsTrafficLightBudgetColors",
        hintKey: "settingsTrafficLightHint",
        event: VexoEvents.TRAFFIC_LIGHT_BUDGET_COLORS_TOGGLE_CHANGED,
      },
      {
        setting: "hideSpecialExpenses",
        labelKey: "hideSpecialExpenses",
        hintKey: "settingsHideSpecialHint",
        event: VexoEvents.HIDE_SPECIAL_EXPENSES_TOGGLE_CHANGED,
      },
      {
        setting: "disableNumberAnimations",
        labelKey: "settingsAnimateNumbers",
        event: VexoEvents.DISABLE_NUMBER_ANIMATIONS_TOGGLE_CHANGED,
        isInverted: true,
      },
    ],
  },
];

/** Every on/off setting, grouped by the part of the app it changes. */
const SettingsToggles = ({ multiTraveller }: { multiTraveller: boolean }) => {
  const layout = useLayoutProfile();
  const { settings, updateSetting } = useContext(SettingsContext);

  const change = async ({ setting, event }: Toggle) => {
    const enabled = !settings[setting];
    trackEvent(event, { enabled });
    if (!(await updateSetting(setting, enabled))) {
      Alert.alert(i18n.t("settingsSaveFailed"));
    }
  };

  return (
    <>
      {TOGGLE_GROUPS.map(({ titleKey, toggles }) => (
        <SettingsGroup key={titleKey} title={i18n.t(titleKey)}>
          {toggles
            .filter((toggle) => multiTraveller || !toggle.onlyWithOthers)
            .map((toggle) => (
              <SettingsSwitch
                key={toggle.setting}
                testID={`settings-toggle-${toggle.setting}`}
                label={i18n.t(toggle.labelKey)}
                hint={toggle.hintKey ? i18n.t(toggle.hintKey) : undefined}
                state={
                  Boolean(settings[toggle.setting]) !==
                  Boolean(toggle.isInverted)
                }
                toggleState={() => change(toggle)}
                style={{
                  paddingHorizontal: layout.space(3),
                  paddingVertical: layout.space(2),
                }}
              />
            ))}
        </SettingsGroup>
      ))}
    </>
  );
};

export default SettingsToggles;

SettingsToggles.propTypes = {
  multiTraveller: PropTypes.bool.isRequired,
};
