import React from "react";

import { i18n } from "../../../i18n/i18n";
import {
  GOALS,
  IDEA_TEXT,
  saveIdeasState,
  type Goal,
} from "../../../util/premium-ideas";
import { trackEvent } from "../../../util/vexo-tracking";
import { VexoEvents } from "../../../util/vexo-constants";
import ActionRow from "../../UI/ActionRow";
import IdeaCard from "./IdeaCard";

/** Idea 1: one question on the empty list, whose answer picks the Premium headline. */
const FirstDayGoal = ({ onAnswer }: { onAnswer: (goal?: Goal) => void }) => {
  const answer = (goal?: Goal) => {
    saveIdeasState({ goal, isGoalAsked: true });
    trackEvent(VexoEvents.FIRST_DAY_GOAL, { goal: goal ?? "later" });
    onAnswer(goal);
  };
  return (
    <IdeaCard testID="idea-goal" title={IDEA_TEXT.goalQuestion}>
      {GOALS.map((goal) => (
        <ActionRow
          key={goal}
          testID={`idea-goal-${goal}`}
          icon={IDEA_TEXT.goals[goal].icon}
          label={IDEA_TEXT.goals[goal].answer}
          style={{ marginBottom: 0 }}
          onPress={() => answer(goal)}
        />
      ))}
      <ActionRow
        testID="idea-goal-later"
        label={i18n.t("later")}
        showChevron={false}
        style={{ marginBottom: 0 }}
        onPress={() => answer()}
      />
    </IdeaCard>
  );
};

export default FirstDayGoal;
