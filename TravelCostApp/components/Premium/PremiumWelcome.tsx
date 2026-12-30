import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { DateTime } from "luxon";

import { GlobalStyles } from "../../constants/styles";
import { i18n } from "../../i18n/i18n";
import { useLayoutProfile } from "../../store/layout-context";
import { _toDayMonthString } from "../../util/dateTime";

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
      <Ionicons
        name="checkmark-circle"
        size={layout.type(72)}
        color={GlobalStyles.colors.primary700}
      />
      <Text
        accessibilityRole="header"
        style={[styles.title, { fontSize: layout.type(28) }]}
      >
        {i18n.t("premiumStatusTitle")}
      </Text>
      {lines.map((line) => (
        <Text
          key={line}
          style={[
            styles.text,
            { fontSize: layout.type(17), lineHeight: layout.type(24) },
          ]}
        >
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
  title: {
    color: GlobalStyles.colors.primary800,
    fontWeight: "800",
    textAlign: "center",
  },
  text: {
    color: GlobalStyles.colors.textColor,
    textAlign: "center",
  },
});
