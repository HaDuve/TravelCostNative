import React, { useContext } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GlobalStyles } from "../../constants/styles";
import { AuthContext } from "../../store/auth-context";
import { useLayoutProfile } from "../../store/layout-context";
import { SIDEBAR_WIDTH } from "../../util/layout";

/** Paints the bottom safe area: like the tab bar, or like the sidebar and the page where the sidebar replaces it. */
export default function BottomInset() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useLayoutProfile();
  const { isAuthenticated } = useContext(AuthContext);

  if (!insets.bottom) return null;

  const hasSidebar = isDesktop && isAuthenticated;
  return (
    <View
      testID="bottom-inset"
      style={[
        styles.inset,
        { height: insets.bottom },
        hasSidebar && styles.page,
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
    backgroundColor: GlobalStyles.colors.gray500,
  },
  page: {
    backgroundColor: GlobalStyles.colors.backgroundColor,
  },
  sidebar: {
    width: SIDEBAR_WIDTH,
    backgroundColor: GlobalStyles.colors.gray300,
    borderRightWidth: 1,
    borderRightColor: GlobalStyles.colors.gray500,
  },
});
