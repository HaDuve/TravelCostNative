import React, { useContext, useMemo } from "react";

import { MAX_TRIPS_NONPREMIUM } from "../../../confAppConstants";
import { UserContext } from "../../../store/user-context";
import {
  createCategoryListStore,
  isDefaultCategoryList,
} from "../../../util/category-list";
import {
  IDEA_TEXT,
  ideasState,
  trialDay,
  useCustomerInfo,
} from "../../../util/premium-ideas";
import ActionRow from "../../UI/ActionRow";
import IdeaCard from "./IdeaCard";

type TrialStepsProps = {
  navigation: { navigate: (screen: string, params?: object) => void };
};

/** Idea 5: during the free trial, the three things Premium adds, until all are done. */
const TrialSteps = ({ navigation }: TrialStepsProps) => {
  const { tripHistory } = useContext(UserContext);
  const trial = trialDay(useCustomerInfo(true));
  const categoryStore = useMemo(() => createCategoryListStore(), []);
  if (!trial) return null;

  const categories = categoryStore.getCached();
  const steps = [
    {
      key: "category",
      label: IDEA_TEXT.trialCategory,
      isDone: Boolean(categories?.length) && !isDefaultCategoryList(categories),
      go: () => navigation.navigate("ManageCategory"),
    },
    {
      key: "budget",
      label: IDEA_TEXT.trialBudget,
      isDone: (tripHistory?.length ?? 0) > MAX_TRIPS_NONPREMIUM,
      go: () => navigation.navigate("ManageTrip", { mode: "addAnother" }),
    },
    {
      key: "rate",
      label: IDEA_TEXT.trialRate,
      isDone: ideasState().hasNewRate === true,
      go: () => navigation.navigate("Settings"),
    },
  ];
  if (steps.every(({ isDone }) => isDone)) return null;

  return (
    <IdeaCard
      testID="idea-trial-steps"
      title={IDEA_TEXT.trialTitle(trial.day, trial.total)}
      text={IDEA_TEXT.trialText}
    >
      {steps.map(({ key, label, isDone, go }) => (
        <ActionRow
          key={key}
          testID={`idea-trial-${key}`}
          label={label}
          icon={isDone ? "checkmark-circle" : "ellipse-outline"}
          disabled={isDone}
          showChevron={!isDone}
          style={{ marginBottom: 0 }}
          onPress={go}
        />
      ))}
    </IdeaCard>
  );
};

export default TrialSteps;
