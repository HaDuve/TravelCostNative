import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import PropTypes from "prop-types";
import { ActivityIndicator } from "react-native-paper";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { GlobalStyles } from "../../constants/styles";
import { useLayoutProfile } from "../../store/layout-context";

type TipButtonProps = {
  label: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  /** From the App Store, in the buyer's currency. Missing while it loads. */
  price?: string;
  /** Next to each other, or one below the other for large system text. */
  isStacked?: boolean;
  isBusy?: boolean;
  disabled?: boolean;
  onPress: () => void;
  testID?: string;
};

const TipButton = ({
  label,
  icon,
  price,
  isStacked = false,
  isBusy = false,
  disabled = false,
  onPress,
  testID,
}: TipButtonProps) => {
  const layout = useLayoutProfile();
  const iconSize = layout.type(26);

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={[label, price].filter(Boolean).join(", ")}
      accessibilityState={{ busy: isBusy, disabled }}
      disabled={disabled}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        isStacked ? styles.stacked : styles.sideBySide,
        {
          gap: layout.space(1),
          paddingHorizontal: layout.space(isStacked ? 3 : 1),
          paddingVertical: layout.space(2),
        },
        disabled && !isBusy && styles.disabled,
        pressed && GlobalStyles.pressedActionRow,
      ]}
    >
      <View style={{ height: iconSize, justifyContent: "center" }}>
        {isBusy ? (
          <ActivityIndicator
            size={iconSize - 4}
            color={GlobalStyles.colors.primary700}
          />
        ) : (
          <Ionicons
            name={icon}
            size={iconSize}
            color={GlobalStyles.colors.primary700}
          />
        )}
      </View>
      <Text
        style={[
          styles.label,
          isStacked ? styles.labelStacked : styles.labelCentered,
          { fontSize: layout.type(14) },
        ]}
      >
        {label}
      </Text>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[styles.price, { fontSize: layout.type(17) }]}
      >
        {price ?? "…"}
      </Text>
    </Pressable>
  );
};

export default TipButton;

TipButton.propTypes = {
  label: PropTypes.string.isRequired,
  icon: PropTypes.string.isRequired,
  price: PropTypes.string,
  isStacked: PropTypes.bool,
  isBusy: PropTypes.bool,
  disabled: PropTypes.bool,
  onPress: PropTypes.func.isRequired,
  testID: PropTypes.string,
};

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    backgroundColor: GlobalStyles.colors.primary50,
    borderRadius: 12,
    minHeight: 48,
  },
  sideBySide: {
    // Same height for all three, prices on one line.
    flex: 1,
    justifyContent: "space-between",
  },
  stacked: {
    flexDirection: "row",
  },
  disabled: {
    opacity: 0.5,
  },
  label: {
    color: GlobalStyles.colors.textColor,
  },
  labelCentered: {
    textAlign: "center",
  },
  labelStacked: {
    flex: 1,
  },
  price: {
    color: GlobalStyles.colors.primary800,
    fontWeight: "700",
  },
});
