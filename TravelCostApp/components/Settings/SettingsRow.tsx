import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import PropTypes from "prop-types";
import { ActivityIndicator } from "react-native-paper";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { GlobalStyles } from "../../constants/styles";
import { useLayoutProfile } from "../../store/layout-context";

type SettingsRowProps = {
  label: string;
  /** One short line below the label. */
  hint?: string;
  /** The hint says what went wrong with the last press. */
  isHintError?: boolean;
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
            { fontSize: layout.type(16) },
            isPrimary && styles.labelPrimary,
            tone === "destructive" && styles.labelDestructive,
          ]}
        >
          {label}
        </Text>
        {hint ? (
          <Text
            style={[
              styles.hint,
              { fontSize: layout.type(13) },
              isPrimary && styles.hintPrimary,
              isHintError && styles.hintError,
            ]}
          >
            {hint}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text style={[styles.value, { fontSize: layout.type(16) }]}>
          {value}
        </Text>
      ) : null}
      {isBusy ? (
        <ActivityIndicator
          testID={testID ? `${testID}-busy` : undefined}
          size={layout.type(20)}
          color={GlobalStyles.colors.primary700}
        />
      ) : icon ? (
        <Ionicons
          name={icon}
          size={layout.type(20)}
          color={
            isPrimary
              ? GlobalStyles.colors.primary700
              : GlobalStyles.colors.gray700
          }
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
    minHeight: 48,
  },
  rowPrimary: {
    backgroundColor: GlobalStyles.colors.primary50,
  },
  pressed: {
    opacity: 0.6,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  label: {
    color: GlobalStyles.colors.textColor,
  },
  labelPrimary: {
    color: GlobalStyles.colors.primary800,
    fontWeight: "600",
  },
  labelDestructive: {
    color: GlobalStyles.colors.error500,
  },
  hint: {
    color: GlobalStyles.colors.gray700,
  },
  hintPrimary: {
    color: GlobalStyles.colors.textColor,
  },
  hintError: {
    color: GlobalStyles.colors.error500,
  },
  value: {
    color: GlobalStyles.colors.gray700,
  },
});
