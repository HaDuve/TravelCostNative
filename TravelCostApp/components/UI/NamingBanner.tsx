import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import PropTypes from "prop-types";

import {
  Colors,
  Elevation,
  Pressed,
  Radius,
  scaled,
  TOUCH_TARGET,
  Type,
} from "../../constants/theme";
import { i18n } from "../../i18n/i18n";

const NAME_IT_HEIGHT = scaled(38);
/** The pill is lower than a finger needs, so it listens a little beyond its edge. */
const NAME_IT_HIT_SLOP = {
  top: Math.max(0, (TOUCH_TARGET - NAME_IT_HEIGHT) / 2),
  bottom: Math.max(0, (TOUCH_TARGET - NAME_IT_HEIGHT) / 2),
};

type NamingBannerProps = {
  onNameIt: () => void;
  onLater: () => void;
};

/**
 * Asks for a name for the first budget, which starts without one. It stays
 * small and quiet: the main thing to do on that screen is the first Expense.
 */
function NamingBanner({ onNameIt, onLater }: NamingBannerProps) {
  const press = (action: () => void) => () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    action();
  };
  return (
    <View testID="naming-banner" style={styles.container}>
      <Text style={styles.message}>{i18n.t("namingBannerText")}</Text>
      <View style={styles.actions}>
        <Pressable
          testID="naming-banner-later"
          accessibilityRole="button"
          style={({ pressed }) => [styles.later, pressed && Pressed.dim]}
          onPress={press(onLater)}
        >
          <Text style={styles.laterLabel}>{i18n.t("later")}</Text>
        </Pressable>
        <Pressable
          testID="naming-banner-name-it"
          accessibilityRole="button"
          hitSlop={NAME_IT_HIT_SLOP}
          style={({ pressed }) => [styles.nameIt, pressed && Pressed.scale]}
          onPress={press(onNameIt)}
        >
          <Ionicons
            name="create-outline"
            size={scaled(18)}
            color={Colors.brand}
          />
          <Text style={styles.nameItLabel}>{i18n.t("namingBannerNameIt")}</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default NamingBanner;

NamingBanner.propTypes = {
  onNameIt: PropTypes.func.isRequired,
  onLater: PropTypes.func.isRequired,
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.tint,
    borderRadius: Radius.lg,
    gap: 6,
    paddingBottom: 10,
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  message: {
    ...Type.subhead,
  },
  actions: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
    justifyContent: "flex-end",
  },
  later: {
    justifyContent: "center",
    minHeight: TOUCH_TARGET,
    paddingHorizontal: 12,
  },
  laterLabel: {
    ...Type.subheadStrong,
    color: Colors.ink2,
  },
  nameIt: {
    ...Elevation.card,
    alignItems: "center",
    backgroundColor: Colors.surface,
    borderRadius: Radius.pill,
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
    minHeight: NAME_IT_HEIGHT,
    paddingHorizontal: 16,
  },
  nameItLabel: {
    ...Type.subheadStrong,
    color: Colors.brand,
  },
});
