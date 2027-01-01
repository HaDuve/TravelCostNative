import React from "react";
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { Colors, scaled } from "../../constants/theme";

export type AvatarProps = {
  name: string | null | undefined;
  /** Diameter in points, before the iPad and Mac scale. */
  size?: number;
  /** Filled: the Nomad who paid, or the signed-in Nomad. */
  filled?: boolean;
  /** A ring in the color of what is behind it, so stacked avatars stay apart. */
  ringColor?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** A Nomad's initial in a circle. */
function Avatar({
  name,
  size = 32,
  filled = false,
  ringColor,
  style,
  testID,
}: AvatarProps) {
  const diameter = scaled(size);
  const initial = (name ?? "").trim().slice(0, 1).toUpperCase();
  // "+2" and the like keep both characters
  const label = (name ?? "").startsWith("+") ? name : initial;

  return (
    <View
      testID={testID}
      style={[
        styles.avatar,
        {
          width: diameter,
          height: diameter,
          borderRadius: diameter / 2,
          backgroundColor: filled ? Colors.brand : Colors.tint2,
        },
        ringColor != null && {
          borderWidth: Math.max(1.5, diameter * 0.07),
          borderColor: ringColor,
        },
        style,
      ]}
    >
      <Text
        allowFontScaling={false}
        numberOfLines={1}
        style={[
          styles.initial,
          {
            fontSize: Math.round(
              diameter * (label && label.length > 1 ? 0.4 : 0.46),
            ),
            color: filled ? Colors.onBrand : Colors.brand,
          },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

export default React.memo(Avatar);

const styles = StyleSheet.create({
  avatar: {
    alignItems: "center",
    justifyContent: "center",
  },
  initial: {
    fontWeight: "700",
    textAlign: "center",
  },
});
