import React, { useCallback, useContext, useState } from "react";
import { Linking } from "react-native";
import {
  type NavigationProp,
  type ParamListBase,
  useFocusEffect,
  useNavigation,
} from "@react-navigation/native";
import Constants from "expo-constants";

import { FOOD_FOR_NOMADS_URL, PRIVACY_POLICY_URL } from "../../constants/links";
import { i18n } from "../../i18n/i18n";
import { useCriticalOta } from "../../store/critical-ota-context";
import { NetworkContext } from "../../store/network-context";
import { toDateTimeLabel } from "../../util/dateTime";
import { type EasUpdateInfo, getEasUpdateInfo } from "../../util/easUpdateInfo";
import safeLogError from "../../util/error";
import { VexoEvents } from "../../util/vexo-constants";
import { trackEvent } from "../../util/vexo-tracking";
import SettingsGroup from "./SettingsGroup";
import SettingsRow from "./SettingsRow";

const openPage = (url: string) => Linking.openURL(url).catch(safeLogError);

/** Version, a waiting update, who makes the app, and the two web pages that belong to it. */
const AboutGroup = () => {
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const { isConnected, strongConnection } = useContext(NetworkContext);
  const { updateReady, requestCheckAndFetch, applyReload } = useCriticalOta();
  const checkForNewer = Boolean(isConnected && strongConnection);
  const [info, setInfo] = useState<EasUpdateInfo | null>(null);
  const [isApplying, setIsApplying] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let isCurrent = true;
      getEasUpdateInfo({ checkForNewer }).then((next) => {
        if (isCurrent) setInfo(next);
      });
      return () => {
        isCurrent = false;
      };
    }, [checkForNewer]),
  );

  const applyUpdate = async () => {
    setHasFailed(false);
    setIsApplying(true);
    try {
      const isReady = updateReady || (await requestCheckAndFetch()).updateReady;
      if (!isReady) throw new Error("Update not available");
      // Also for a critical one: CriticalUpdateHost tries its restart only once.
      await applyReload();
    } catch (error) {
      safeLogError(error);
      setHasFailed(true);
    } finally {
      setIsApplying(false);
    }
  };

  const hasUpdate = updateReady || Boolean(info?.newerUpdateAvailable);

  return (
    <SettingsGroup title={i18n.t("settingsGroupAbout")} testID="settings-about">
      {hasUpdate ? (
        <SettingsRow
          testID="settings-apply-update"
          label={i18n.t("settingsApplyUpdate")}
          hint={i18n.t(
            hasFailed ? "settingsApplyUpdateError" : "settingsUpdateReady",
          )}
          isHintError={hasFailed}
          icon="refresh-outline"
          isBusy={isApplying}
          onPress={applyUpdate}
        />
      ) : null}
      <SettingsRow
        testID="settings-about-me"
        label={i18n.t("aboutMeRow")}
        hint={i18n.t("aboutMeRowHint")}
        icon="chevron-forward-outline"
        onPress={() => {
          trackEvent(VexoEvents.ABOUT_ME_PRESSED);
          navigation.navigate("AboutMe");
        }}
      />
      <SettingsRow
        testID="settings-version"
        label={i18n.t("settingsVersion")}
        hint={
          info?.runningUpdateCreatedAt
            ? i18n.t("settingsUpdatedAt", {
                date: toDateTimeLabel(info.runningUpdateCreatedAt),
              })
            : undefined
        }
        value={Constants.expoConfig?.version}
      />
      <SettingsRow
        testID="settings-privacy-policy"
        label={i18n.t("paywallPP")}
        icon="open-outline"
        onPress={() => openPage(PRIVACY_POLICY_URL)}
      />
      <SettingsRow
        testID="settings-food-for-nomads"
        label="Food For Nomads"
        hint={i18n.t("foodForNomadsHint")}
        icon="open-outline"
        onPress={() => {
          trackEvent(VexoEvents.VISIT_FOOD_FOR_NOMADS_PRESSED);
          openPage(FOOD_FOR_NOMADS_URL);
        }}
      />
    </SettingsGroup>
  );
};

export default AboutGroup;
