import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import * as Haptics from "expo-haptics";

import { GlobalStyles } from "../../constants/styles";
import { useLayoutProfile } from "../../store/layout-context";
import { ActionRowTokens } from "../../styles/action-row-tokens";

type PaywallButtonProps = {
  testID: string;
  label: string;
  isBusy?: boolean;
  disabled?: boolean;
  onPress: () => void;
};

/** The one filled button of the Premium page. */
const PaywallButton = ({
  testID,
  label,
  isBusy = false,
  disabled = false,
  onPress,
}: PaywallButtonProps) => {
  const layout = useLayoutProfile();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: isBusy, disabled: disabled || isBusy }}
      disabled={disabled || isBusy}
      style={({ pressed }) => [
        styles.button,
        { padding: layout.space(3) },
        disabled && styles.disabled,
        pressed && ActionRowTokens.press,
      ]}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress();
      }}
    >
      {isBusy ? (
        <ActivityIndicator color="#FFFFFF" />
      ) : (
        <Text style={[styles.label, { fontSize: layout.type(18) }]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
};

export default PaywallButton;

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    backgroundColor: GlobalStyles.colors.primary700,
    borderRadius: ActionRowTokens.borderRadius,
    justifyContent: "center",
    minHeight: 56,
  },
  disabled: {
    opacity: 0.5,
  },
  label: {
    color: "#FFFFFF",
    fontWeight: "700",
    textAlign: "center",
  },
});
