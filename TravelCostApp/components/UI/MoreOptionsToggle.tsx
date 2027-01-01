import React from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import {
  Colors,
  Pressed,
  scaled,
  TOUCH_TARGET,
  Type,
} from "../../constants/theme";
import { i18n } from "../../i18n/i18n";

type MoreOptionsToggleProps = {
  /** The options are showing. */
  expanded: boolean;
  onPress: () => void;
  /** Instead of "More options" and "Fewer options". */
  label?: string;
  testID?: string;
};

/** Opens and closes the fields of a form that are rarely needed. */
const MoreOptionsToggle = ({
  expanded,
  onPress,
  label,
  testID,
}: MoreOptionsToggleProps) => (
  <Pressable
    testID={testID}
    accessibilityRole="button"
    accessibilityState={{ expanded }}
    onPress={onPress}
    style={({ pressed }) => [styles.toggle, pressed && Pressed.dim]}
  >
    <Text style={styles.text}>
      {label ?? i18n.t(expanded ? "showLessOptions" : "showMoreOptions")}
    </Text>
    <Ionicons
      name={expanded ? "chevron-up" : "chevron-down"}
      size={scaled(16)}
      color={Colors.brand2}
    />
  </Pressable>
);

export default MoreOptionsToggle;

const styles = StyleSheet.create({
  toggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    gap: 6,
    minHeight: TOUCH_TARGET,
    paddingHorizontal: 12,
  },
  text: {
    ...Type.subheadStrong,
    color: Colors.brand2,
  },
});
