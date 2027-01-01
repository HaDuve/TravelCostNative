import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { DateTime } from "luxon";

import { Colors, scaled, Type } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";
import { useLayoutProfile } from "../../store/layout-context";
import { _toDayMonthString } from "../../util/dateTime";
import type { Plan } from "../../util/paywall";
import { reminderDay } from "../../util/trial-reminder";
import { planPriceText } from "./PlanCard";

const MARK = scaled(36);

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
      style={{ paddingHorizontal: layout.space(1) }}
    >
      {steps.map(({ icon, when, what }, index) => (
        <View
          key={icon}
          accessible
          style={[styles.step, { gap: layout.space(2) }]}
        >
          <View style={styles.rail}>
            <View style={styles.mark}>
              <Ionicons name={icon} size={scaled(18)} color={Colors.brand} />
            </View>
            {index < steps.length - 1 && <View style={styles.line} />}
          </View>
          <View
            style={[
              styles.texts,
              index < steps.length - 1 && { paddingBottom: layout.space(3) },
            ]}
          >
            <Text style={styles.when}>{when}</Text>
            <Text style={styles.what}>{what}</Text>
          </View>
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
  rail: {
    alignItems: "center",
    width: MARK,
  },
  mark: {
    alignItems: "center",
    justifyContent: "center",
    width: MARK,
    height: MARK,
    borderRadius: MARK / 2,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  // joins one day of the trial to the next
  line: {
    flex: 1,
    width: 2,
    marginVertical: 4,
    borderRadius: 1,
    backgroundColor: Colors.lineStrong,
  },
  texts: {
    flex: 1,
    gap: 2,
    // the first line sits on the middle of its mark
    paddingTop: (MARK - Type.subheadStrong.lineHeight) / 2,
  },
  when: {
    ...Type.subheadStrong,
    ...Type.numeric,
  },
  what: {
    ...Type.subhead,
    color: Colors.ink2,
  },
});
