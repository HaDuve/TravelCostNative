import React from "react";
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import PropTypes from "prop-types";

import { Colors, Pressed, scaled, TOUCH_TARGET } from "../../constants/theme";

type RoundIconButtonProps = {
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  /** What the button does, for VoiceOver. */
  accessibilityLabel: string;
  /** Filled in the brand color: the thing it switches is on. */
  active?: boolean;
  /** "plain" has no surface of its own, for a button that sits on a card. */
  variant?: "surface" | "plain";
  /** "danger": the button deletes something. */
  tone?: "default" | "danger";
  /** A red dot: something new waits behind the button. */
  badge?: boolean;
  size?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** A round button with one icon: the action a header keeps at hand. */
function RoundIconButton({
  icon,
  onPress,
  accessibilityLabel,
  active = false,
  variant = "surface",
  tone = "default",
  badge = false,
  size = 40,
  style,
  testID,
}: RoundIconButtonProps) {
  const diameter = scaled(size);
  const slop = Math.max(0, Math.ceil((TOUCH_TARGET - diameter) / 2));
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: active }}
      hitSlop={slop}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { width: diameter, height: diameter, borderRadius: diameter / 2 },
        variant === "surface" && styles.surface,
        active && styles.active,
        pressed && Pressed.dim,
        style,
      ]}
    >
      <Ionicons
        name={icon}
        size={Math.round(diameter * 0.5)}
        color={
          active
            ? Colors.onBrand
            : tone === "danger"
              ? Colors.negativeText
              : Colors.ink
        }
      />
      {badge && (
        <View
          testID={testID ? `${testID}-badge` : undefined}
          style={styles.badge}
        />
      )}
    </Pressable>
  );
}

export default RoundIconButton;

RoundIconButton.propTypes = {
  icon: PropTypes.string.isRequired,
  onPress: PropTypes.func.isRequired,
  accessibilityLabel: PropTypes.string.isRequired,
  active: PropTypes.bool,
  variant: PropTypes.oneOf(["surface", "plain"]),
  tone: PropTypes.oneOf(["default", "danger"]),
  badge: PropTypes.bool,
  size: PropTypes.number,
  style: PropTypes.oneOfType([PropTypes.object, PropTypes.array]),
  testID: PropTypes.string,
};

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    justifyContent: "center",
  },
  surface: {
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.lineStrong,
  },
  active: {
    backgroundColor: Colors.brand,
    borderColor: Colors.brand,
  },
  badge: {
    position: "absolute",
    top: 0,
    right: 0,
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.canvas,
    backgroundColor: Colors.negative,
  },
});
