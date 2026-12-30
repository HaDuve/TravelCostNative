import React, { useCallback, useContext, useState } from "react";
import { Alert } from "react-native";
import {
  type NavigationProp,
  type ParamListBase,
  useFocusEffect,
  useNavigation,
} from "@react-navigation/native";
import Purchases from "react-native-purchases";

import { i18n } from "../../i18n/i18n";
import { NetworkContext } from "../../store/network-context";
import { UserContext } from "../../store/user-context";
import safeLogError from "../../util/error";
import { openPaywall } from "../../util/paywall";
import { VexoEvents } from "../../util/vexo-constants";
import { trackEvent } from "../../util/vexo-tracking";
import { ENTITLEMENT_ID } from "../Premium/PremiumConstants";
import SettingsGroup, { type SettingsMessage } from "./SettingsGroup";
import SettingsRow from "./SettingsRow";

/** Premium: its state for members; buying and restoring it for everyone else. */
const PremiumGroup = () => {
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const { isConnected } = useContext(NetworkContext);
  const { isPremium, checkPremium } = useContext(UserContext);
  const [isRestoring, setIsRestoring] = useState(false);
  const [message, setMessage] = useState<SettingsMessage | null>(null);

  useFocusEffect(
    useCallback(() => {
      checkPremium();
      // checkPremium is a new function on every render of the User context.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const openCustomer = () => {
    trackEvent(VexoEvents.CUSTOMER_SCREEN_PRESSED);
    navigation.navigate("Customer");
  };

  const showPaywall = () => {
    if (!isConnected) {
      Alert.alert(i18n.t("noConnection"), i18n.t("checkConnectionError"));
      return;
    }
    trackEvent(VexoEvents.VIEW_PAYWALL_PRESSED);
    openPaywall(navigation, "settings");
  };

  const restore = async () => {
    trackEvent(VexoEvents.RESTORE_PURCHASES_PRESSED);
    setMessage(null);
    setIsRestoring(true);
    try {
      const { entitlements } = await Purchases.restorePurchases();
      if (entitlements.active[ENTITLEMENT_ID]) {
        await checkPremium();
        setMessage({ text: i18n.t("restoreDone") });
      } else {
        setMessage({ text: i18n.t("restoreNothing") });
      }
    } catch (error) {
      // Closing Apple's sign-in is an answer, not a failure.
      if (!error?.userCancelled) {
        safeLogError(error);
        setMessage({ text: i18n.t("restoreFailed"), isError: true });
      }
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <SettingsGroup
      title={i18n.t("settingsGroupPremium")}
      message={message}
      testID="settings-premium"
    >
      {isPremium ? (
        <SettingsRow
          testID="settings-premium-status"
          label={i18n.t("settingsPremiumMember")}
          value={i18n.t("settingsPremiumActive")}
          icon="chevron-forward-outline"
          onPress={openCustomer}
        />
      ) : (
        <SettingsRow
          testID="settings-premium-buy"
          tone="primary"
          label={i18n.t("becomePremium")}
          hint={i18n.t("settingsPremiumHint")}
          icon="diamond-outline"
          onPress={showPaywall}
        />
      )}
      {isPremium ? null : (
        <SettingsRow
          testID="settings-premium-restore"
          label={i18n.t("restorePurchases")}
          isBusy={isRestoring}
          onPress={restore}
        />
      )}
    </SettingsGroup>
  );
};

export default PremiumGroup;
