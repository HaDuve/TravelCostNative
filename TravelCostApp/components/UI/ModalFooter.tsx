import React from "react";
import {
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Colors } from "../../constants/theme";
import { layoutFor } from "../../util/layout";

type ModalFooterProps = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * The bar at the bottom of a full-screen modal that holds its action. It
 * stays put while the content scrolls, and keeps clear of the home indicator.
 */
const ModalFooter = ({ children, style, testID }: ModalFooterProps) => {
  const layout = layoutFor(useWindowDimensions());
  const insets = useSafeAreaInsets();

  return (
    <View
      testID={testID}
      style={[
        styles.footer,
        {
          paddingHorizontal: layout.space(3),
          paddingTop: layout.space(2),
          paddingBottom: Math.max(insets.bottom, layout.space(2)),
        },
        style,
      ]}
    >
      {children}
    </View>
  );
};

export default ModalFooter;

const styles = StyleSheet.create({
  footer: {
    backgroundColor: Colors.canvas,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.lineStrong,
  },
});
