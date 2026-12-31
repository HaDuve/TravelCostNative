import React, { useContext } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Colors } from "../../constants/theme";
import { AuthContext } from "../../store/auth-context";
import { useLayoutProfile } from "../../store/layout-context";
import { SIDEBAR_WIDTH } from "../../util/layout";

/**
 * Paints the bottom safe area like what stands above it: the tab bar, the
 * sidebar and the page where the sidebar replaces it, or the page alone
 * before someone is signed in.
 */
export default function BottomInset() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useLayoutProfile();
  const { isAuthenticated } = useContext(AuthContext);

  if (!insets.bottom) return null;

  const hasSidebar = isDesktop && isAuthenticated;
  const hasTabBar = !isDesktop && isAuthenticated;
  return (
    <View
      testID="bottom-inset"
      style={[
        styles.inset,
        { height: insets.bottom },
        hasTabBar && styles.tabBar,
      ]}
    >
      {hasSidebar && (
        <View testID="bottom-inset-sidebar" style={styles.sidebar} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  inset: {
    flexDirection: "row",
    backgroundColor: Colors.canvas,
  },
  tabBar: {
    backgroundColor: Colors.surface,
  },
  sidebar: {
    width: SIDEBAR_WIDTH,
    backgroundColor: Colors.surface,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: Colors.lineStrong,
  },
});
