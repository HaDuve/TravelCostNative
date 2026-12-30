import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { DateTime } from "luxon";

import { GlobalStyles } from "../../constants/styles";
import { i18n } from "../../i18n/i18n";
import { useLayoutProfile } from "../../store/layout-context";
import { _toDayMonthString } from "../../util/dateTime";
import type { Plan } from "../../util/paywall";
import { reminderDay } from "../../util/trial-reminder";
import { planPriceText } from "./PlanCard";

type Step = {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  when: string;
  what: string;
};

/** What happens during the free trial, and on which day the first payment is due. */
const TrialTimeline = ({ plan }: { plan: Plan }) => {
  const layout = useLayoutProfile();
  const dateAfter = (days: number) =>
    _toDayMonthString(DateTime.now().plus({ days }));
  const remindAfter = reminderDay(plan.trialDays);
  const steps: Step[] = [
    {
      icon: "lock-open-outline",
      when: i18n.t("paywallTimelineToday"),
      what: i18n.t("paywallTimelineStart"),
    },
    ...(remindAfter === null
      ? []
      : [
          {
            icon: "notifications-outline" as const,
            when: dateAfter(remindAfter),
            what: i18n.t("paywallTimelineReminder"),
          },
        ]),
    {
      icon: "card-outline",
      when: dateAfter(plan.trialDays),
      what: i18n.t("paywallTimelineCharge", { price: planPriceText(plan) }),
    },
  ];

  return (
    <View
      testID="paywall-timeline"
      style={{ gap: layout.space(2), paddingHorizontal: layout.space(3) }}
    >
      {steps.map(({ icon, when, what }) => (
        <View
          key={icon}
          accessible
          style={[styles.step, { gap: layout.space(2) }]}
        >
          <Ionicons
            name={icon}
            size={layout.type(22)}
            color={GlobalStyles.colors.primary700}
          />
          <Text style={[styles.text, { fontSize: layout.type(15) }]}>
            <Text style={styles.when}>{when}</Text>
            {`\n${what}`}
          </Text>
        </View>
      ))}
    </View>
  );
};

export default TrialTimeline;

const styles = StyleSheet.create({
  step: {
    flexDirection: "row",
  },
  text: {
    color: GlobalStyles.colors.textColor,
    flex: 1,
  },
  when: {
    fontWeight: "700",
  },
});
