import { useContext, useEffect } from "react";
import { View, Alert, StyleSheet } from "react-native";
import React from "react";
import * as Haptics from "expo-haptics";
import PropTypes from "prop-types";

import { UserContext } from "../../store/user-context";
import { NetworkContext } from "../../store/network-context";
import { useLayoutProfile } from "../../store/layout-context";
import RoundIconButton from "../UI/RoundIconButton";
import { i18n } from "../../i18n/i18n";
import { fetchChangelog } from "../../util/http";
import { getMMKVString, MMKV_KEYS } from "../../store/mmkv";
import { useSignOut } from "../../hooks/useSignOut";
import { trackEvent } from "../../util/vexo-tracking";
import { VexoEvents } from "../../util/vexo-constants";

type ProfileToolbarProps = {
  navigation: { navigate: (screen: string, params?: object) => void };
  setIsFetchingLogout: (value: boolean) => void;
};

/**
 * The round buttons right of the title of Budgets: what's new, settings,
 * sign out.
 */
const ProfileToolbar = ({
  navigation,
  setIsFetchingLogout,
}: ProfileToolbarProps) => {
  const signOut = useSignOut();
  const layout = useLayoutProfile();
  const userCtx = useContext(UserContext);
  const netCtx = useContext(NetworkContext);
  const isConnected = netCtx.strongConnection;
  const freshlyCreated = userCtx.freshlyCreated;
  const hasNewChanges = userCtx.hasNewChanges;

  function logoutHandler() {
    // The button answers in the words of the question.
    return Alert.alert(i18n.t("signOutAlertMess"), undefined, [
      { text: i18n.t("cancel"), style: "cancel" },
      {
        text: i18n.t("signoutBtn"),
        style: "destructive",
        onPress: async () => {
          trackEvent(VexoEvents.LOGOUT_PRESSED);
          setIsFetchingLogout(true);
          await signOut();
          setIsFetchingLogout(false);
        },
      },
    ]);
  }

  useEffect(() => {
    async function checkNewChanges() {
      if (!isConnected) return;
      const newestChangelog = await fetchChangelog();
      if (!newestChangelog) return;
      userCtx.setHasNewChanges(true);
      const oldChangelog = getMMKVString(MMKV_KEYS.CHANGELOG_TXT);
      if (oldChangelog == newestChangelog) userCtx.setHasNewChanges(false);
    }
    checkNewChanges();
  }, [isConnected]);

  return (
    <View testID="profile-toolbar-buttons" style={styles.buttons}>
      {!freshlyCreated && (
        <RoundIconButton
          testID="profile-toolbar-changelog"
          icon="newspaper-outline"
          accessibilityLabel={i18n.t("appChanges")}
          badge={hasNewChanges}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            navigation.navigate("Changelog");
            userCtx.setHasNewChanges(false);
          }}
        />
      )}
      {/* The sidebar of a desktop window has the settings already. */}
      {!freshlyCreated && !layout.isDesktop && (
        <RoundIconButton
          testID="profile-toolbar-settings"
          icon="settings-outline"
          accessibilityLabel={i18n.t("settingsTitle")}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            navigation.navigate("Settings");
          }}
        />
      )}
      <RoundIconButton
        testID="profile-toolbar-logout"
        icon="exit-outline"
        accessibilityLabel={i18n.t("signoutBtn")}
        onPress={logoutHandler}
      />
    </View>
  );
};

export default ProfileToolbar;

ProfileToolbar.propTypes = {
  navigation: PropTypes.object,
  setIsFetchingLogout: PropTypes.func,
};

const styles = StyleSheet.create({
  buttons: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
});
