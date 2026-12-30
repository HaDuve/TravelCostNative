jest.mock("../../util/vexo-tracking", () => ({ trackEvent: jest.fn() }));

import { TOGGLE_GROUPS } from "../../components/Settings/SettingsToggles";
import { de, en, fr, ru } from "../../i18n/supportedLanguages";

const OTHER_KEYS = [
  "settingsTitle",
  "settingsSaveFailed",
  "settingsGroupRate",
  "settingsUpdatedAt",
  "settingsRateRefresh",
  "settingsRateRefreshPremium",
  "settingsRateFailed",
  "settingsRateUnavailable",
  "settingsGroupPremium",
  "becomePremium",
  "settingsPremiumHint",
  "settingsPremiumMember",
  "settingsPremiumActive",
  "restorePurchases",
  "restoreDone",
  "restoreNothing",
  "restoreFailed",
  "settingsGroupAccount",
  "deleteAccount",
  "deleteAccountTitle",
  "deleteAccountText",
  "deleteAccountPremium",
  "deleteAccountFailed",
  "deleteAccountLoginAgain",
  "toastAccDeleted",
  "settingsGroupAbout",
  "settingsApplyUpdate",
  "settingsUpdateReady",
  "settingsApplyUpdateError",
  "settingsVersion",
  "paywallPP",
  "foodForNomadsHint",
];

const toggleKeys = TOGGLE_GROUPS.flatMap(({ titleKey, toggles }) => [
  titleKey,
  ...toggles.flatMap(({ labelKey, hintKey }) => [
    labelKey,
    hintKey ?? labelKey,
  ]),
]);

describe("settings screen copy", () => {
  it.each(Object.entries({ en, de, fr, ru }))(
    "is complete in %s",
    (_name, locale) => {
      const missing = [...toggleKeys, ...OTHER_KEYS].filter(
        (key) => !locale[key],
      );
      expect(missing).toEqual([]);
    },
  );
});
