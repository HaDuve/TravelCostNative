import React from "react";
import { ScrollView, StyleSheet, Text } from "react-native";

import { Colors, Type } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";
import { useLayoutProfile } from "../../store/layout-context";
import { PINNED_HEADER_FADE_HEIGHT } from "../../styles/trip-period-layout-tokens";
import { MODAL_MAX_WIDTH } from "../../util/modal-frame-layout";
import {
  GOALS,
  savePremiumMoments,
  type Goal,
} from "../../util/premium-moments";
import { trackEvent } from "../../util/vexo-tracking";
import { VexoEvents } from "../../util/vexo-constants";
import ActionRow from "../UI/ActionRow";
import TextButton from "./TextButton";

const ANSWERS = {
  everyday: { icon: "home-outline", labelKey: "paywallGoalEveryday" },
  abroad: { icon: "airplane-outline", labelKey: "paywallGoalAbroad" },
  friends: { icon: "people-outline", labelKey: "paywallGoalFriends" },
} as const;

type FirstDayGoalProps = {
  /** Without a goal for "Later". */
  onAnswer: (goal?: Goal) => void;
};

/** One question in place of the first, empty list. The answer picks what the Premium page talks about. */
const FirstDayGoal = ({ onAnswer }: FirstDayGoalProps) => {
  const layout = useLayoutProfile();
  const answer = (goal?: Goal) => {
    savePremiumMoments({ goal, isGoalAsked: true });
    trackEvent(VexoEvents.FIRST_DAY_GOAL, { goal: goal ?? "later" });
    onAnswer(goal);
  };
  return (
    <ScrollView
      testID="first-day-goal"
      contentContainerStyle={[
        styles.content,
        {
          gap: layout.space(1),
          padding: layout.space(2),
          // It stands below the pinned header of Expenses.
          paddingTop: layout.space(2) + PINNED_HEADER_FADE_HEIGHT,
          // The add button floats over the end of the screen.
          paddingBottom: layout.space(7) * 2,
        },
      ]}
    >
      <Text accessibilityRole="header" style={styles.title}>
        {i18n.t("paywallGoalQuestion")}
      </Text>
      <Text style={[styles.hint, { marginBottom: layout.space(1) }]}>
        {i18n.t("paywallGoalHint")}
      </Text>
      {GOALS.map((goal) => (
        <ActionRow
          key={goal}
          testID={`first-day-goal-${goal}`}
          icon={ANSWERS[goal].icon}
          label={i18n.t(ANSWERS[goal].labelKey)}
          style={{ marginBottom: 0 }}
          onPress={() => answer(goal)}
        />
      ))}
      <TextButton
        testID="first-day-goal-later"
        label={i18n.t("later")}
        onPress={() => answer()}
      />
    </ScrollView>
  );
};

export default FirstDayGoal;

const styles = StyleSheet.create({
  content: {
    alignSelf: "center",
    maxWidth: MODAL_MAX_WIDTH,
    width: "100%",
  },
  title: {
    ...Type.title2,
  },
  hint: {
    ...Type.subhead,
    color: Colors.ink2,
  },
});
