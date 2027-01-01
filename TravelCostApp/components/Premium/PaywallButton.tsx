import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import * as Haptics from "expo-haptics";

import {
  Colors,
  CONTROL_HEIGHT,
  Elevation,
  Pressed,
  Radius,
  Type,
} from "../../constants/theme";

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
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: isBusy, disabled: disabled || isBusy }}
      disabled={disabled || isBusy}
      style={({ pressed }) => [
        styles.button,
        disabled && styles.disabled,
        pressed && Pressed.scale,
      ]}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress();
      }}
    >
      {isBusy ? (
        <ActivityIndicator color={Colors.onBrand} />
      ) : (
        <Text style={styles.label}>{label}</Text>
      )}
    </Pressable>
  );
};

export default PaywallButton;

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    backgroundColor: Colors.brand,
    borderRadius: Radius.lg,
    justifyContent: "center",
    minHeight: CONTROL_HEIGHT + 4,
    paddingHorizontal: 20,
    paddingVertical: 12,
    ...Elevation.floating,
  },
  disabled: {
    opacity: 0.5,
  },
  label: {
    ...Type.headline,
    color: Colors.onBrand,
    textAlign: "center",
  },
});
