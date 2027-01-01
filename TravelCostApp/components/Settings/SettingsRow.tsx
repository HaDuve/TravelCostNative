import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import PropTypes from "prop-types";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { Colors, CONTROL_HEIGHT, scaled, Type } from "../../constants/theme";
import { useLayoutProfile } from "../../store/layout-context";

type SettingsRowProps = {
  label: string;
  /** One short line below the label. */
  hint?: string;
  /** The hint says what went wrong with the last press. */
  isHintError?: boolean;
  /**
   * The other hints this row shows over time. It keeps room for the longest
   * of them, so that the rows below it stay where they are.
   */
  hintRoomFor?: string[];
  /** Current state, on the right. */
  value?: string;
  /** Icon on the right: what a press does (opens a screen, a website, ...). */
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  /** "primary" is the one highlighted row of the screen. */
  tone?: "default" | "primary" | "destructive";
  /** Without it the row only shows something. */
  onPress?: () => void;
  isBusy?: boolean;
  accessibilityHint?: string;
  testID?: string;
};

/** One line of a SettingsGroup that opens or does something. */
const SettingsRow = ({
  label,
  hint,
  isHintError = false,
  hintRoomFor,
  value,
  icon,
  tone = "default",
  onPress,
  isBusy = false,
  accessibilityHint,
  testID,
}: SettingsRowProps) => {
  const layout = useLayoutProfile();
  const isPrimary = tone === "primary";
  const hintStyle = [
    styles.hint,
    isPrimary && styles.hintPrimary,
    isHintError && styles.hintError,
  ];
  const otherHints = hint
    ? (hintRoomFor ?? []).filter((other) => other && other !== hint)
    : [];

  return (
    <Pressable
      testID={testID}
      accessible
      accessibilityRole={onPress ? "button" : "text"}
      accessibilityLabel={[label, value, hint?.trim()]
        .filter(Boolean)
        .join(", ")}
      accessibilityHint={accessibilityHint}
      accessibilityState={onPress ? { busy: isBusy } : undefined}
      disabled={!onPress || isBusy}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.row,
        {
          gap: layout.space(2),
          paddingHorizontal: layout.space(3),
          paddingVertical: layout.space(2),
        },
        isPrimary && styles.rowPrimary,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.texts}>
        <Text
          style={[
            styles.label,
            isPrimary && styles.labelPrimary,
            tone === "destructive" && styles.labelDestructive,
          ]}
        >
          {label}
        </Text>
        {hint && otherHints.length === 0 ? (
          <Text style={hintStyle}>{hint}</Text>
        ) : null}
        {hint && otherHints.length > 0 ? (
          // All hints lie on top of each other: the tallest sets the height.
          <View style={styles.hintRoom}>
            <Text style={[hintStyle, styles.hintLayer]}>{hint}</Text>
            {otherHints.map((other) => (
              <Text
                key={other}
                testID={testID ? `${testID}-hint-room` : undefined}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={[styles.hint, styles.hintLayer, styles.hintGhost]}
              >
                {other}
              </Text>
            ))}
          </View>
        ) : null}
      </View>
      {value ? (
        <Text style={styles.value}>{value}</Text>
      ) : null}
      {isBusy ? (
        <ActivityIndicator
          testID={testID ? `${testID}-busy` : undefined}
          size="small"
          color={Colors.brand2}
        />
      ) : icon ? (
        <Ionicons
          name={icon}
          size={scaled(18)}
          color={isPrimary ? Colors.brand : Colors.ink4}
        />
      ) : null}
    </Pressable>
  );
};

export default SettingsRow;

SettingsRow.propTypes = {
  label: PropTypes.string.isRequired,
  hint: PropTypes.string,
  isHintError: PropTypes.bool,
  hintRoomFor: PropTypes.arrayOf(PropTypes.string),
  value: PropTypes.string,
  icon: PropTypes.string,
  tone: PropTypes.oneOf(["default", "primary", "destructive"]),
  onPress: PropTypes.func,
  isBusy: PropTypes.bool,
  accessibilityHint: PropTypes.string,
  testID: PropTypes.string,
};

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: CONTROL_HEIGHT,
    backgroundColor: Colors.surface,
  },
  rowPrimary: {
    backgroundColor: Colors.tint,
  },
  pressed: {
    backgroundColor: Colors.sunken,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  label: {
    ...Type.callout,
  },
  labelPrimary: {
    color: Colors.brand,
    fontWeight: "600",
  },
  labelDestructive: {
    color: Colors.negativeText,
  },
  hint: {
    ...Type.footnote,
    color: Colors.ink3,
  },
  hintRoom: {
    flexDirection: "row",
  },
  // each takes the whole width and gives it back to the next one
  hintLayer: {
    width: "100%",
    marginRight: "-100%",
  },
  hintGhost: {
    opacity: 0,
  },
  hintPrimary: {
    color: Colors.ink2,
  },
  hintError: {
    color: Colors.negativeText,
  },
  value: {
    ...Type.callout,
    color: Colors.ink3,
  },
});
