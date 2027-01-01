import * as React from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { Colors } from "../../constants/theme";
import {
  DESKTOP_CONTENT_MAX_WIDTH,
  type LayoutProfile,
} from "../../util/layout";

/** Room between the sidebar and the page, and between the page and the window. */
export const DESKTOP_PAGE_PADDING = 24;

type TabPageProps = {
  layout: LayoutProfile;
  children: React.ReactNode;
  /** For the page itself, for example to stand two columns side by side. */
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * The page of a tab: its header and everything below it. Every tab stands in
 * one, so the title and the left edge of the content stay where they are from
 * tab to tab. An iPad centers the page once it is as wide as content gets,
 * and next to the sidebar it fills the window.
 */
export default function TabPage({
  layout,
  children,
  style,
  testID,
}: TabPageProps) {
  return (
    <View style={styles.window}>
      <View
        testID={testID}
        style={[
          styles.page,
          layout.isDesktop
            ? styles.desktop
            : { maxWidth: layout.contentMaxWidth },
          style,
        ]}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  window: {
    flex: 1,
    backgroundColor: Colors.canvas,
  },
  page: {
    flex: 1,
    width: "100%",
    alignSelf: "center",
  },
  desktop: {
    maxWidth: DESKTOP_CONTENT_MAX_WIDTH,
    paddingHorizontal: DESKTOP_PAGE_PADDING,
  },
});
