import React from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Colors, Pressed, Radius, scaled, Type } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";

type TripSwipeLeaveActionProps = {
  onPress: () => void;
};

/** Behind a budget card that is swiped aside: leave that budget. */
function TripSwipeLeaveAction({ onPress }: TripSwipeLeaveActionProps) {
  return (
    <Pressable
      testID="trip-swipe-leave-action"
      accessibilityRole="button"
      accessibilityLabel={i18n.t("leaveTrip")}
      onPress={onPress}
      style={({ pressed }) => [styles.container, pressed && Pressed.dim]}
    >
      <Ionicons name="exit-outline" size={scaled(22)} color={Colors.onBrand} />
      <Text style={styles.label} numberOfLines={2}>
        {i18n.t("leaveTrip")}
      </Text>
    </Pressable>
  );
}

export default TripSwipeLeaveAction;

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    width: scaled(92),
    marginVertical: 6,
    marginLeft: 8,
    paddingHorizontal: 8,
    borderRadius: Radius.lg,
    // the darker red: the label is small white text
    backgroundColor: Colors.negativeText,
  },
  label: {
    ...Type.captionStrong,
    color: Colors.onBrand,
    textAlign: "center",
  },
});
