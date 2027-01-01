import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { DateTime } from "luxon";

import { Colors, Elevation, scaled, Type } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";
import { useLayoutProfile } from "../../store/layout-context";
import { _toDayMonthString } from "../../util/dateTime";

const MARK = scaled(88);

type PremiumWelcomeProps = {
  /** End of the free trial, null when it was paid or restored. */
  trialEnd: DateTime | null;
  /** When the reminder comes, null without permission or trial. */
  reminder: DateTime | null;
};

/** Premium is on: what that means, and what happens next with a trial. */
const PremiumWelcome = ({ trialEnd, reminder }: PremiumWelcomeProps) => {
  const layout = useLayoutProfile();
  const lines = [
    i18n.t("paywallWelcomeText"),
    trialEnd &&
      i18n.t("paywallWelcomeTrial", { date: _toDayMonthString(trialEnd) }),
    reminder &&
      i18n.t("paywallWelcomeReminder", { date: _toDayMonthString(reminder) }),
  ].filter(Boolean);

  return (
    <View
      testID="paywall-welcome"
      accessibilityRole="alert"
      style={[styles.container, { gap: layout.space(3) }]}
    >
      <View style={styles.mark}>
        <Ionicons name="checkmark" size={scaled(44)} color={Colors.onBrand} />
      </View>
      <Text accessibilityRole="header" style={styles.title}>
        {i18n.t("premiumStatusTitle")}
      </Text>
      {lines.map((line) => (
        <Text key={line} style={styles.text}>
          {line}
        </Text>
      ))}
    </View>
  );
};

export default PremiumWelcome;

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    flexGrow: 1,
    justifyContent: "center",
  },
  mark: {
    alignItems: "center",
    justifyContent: "center",
    width: MARK,
    height: MARK,
    borderRadius: MARK / 2,
    backgroundColor: Colors.brand,
    ...Elevation.floating,
  },
  title: {
    ...Type.title1,
    color: Colors.brand,
    textAlign: "center",
  },
  text: {
    ...Type.body,
    color: Colors.ink2,
    textAlign: "center",
    maxWidth: 360,
  },
});
