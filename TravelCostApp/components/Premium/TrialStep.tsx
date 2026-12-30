import React, { useCallback, useContext, useMemo, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";

import { MAX_TRIPS_NONPREMIUM } from "../../confAppConstants";
import { i18n } from "../../i18n/i18n";
import { useLayoutProfile } from "../../store/layout-context";
import { TripContext } from "../../store/trip-context";
import { UserContext } from "../../store/user-context";
import {
  createCategoryListStore,
  ownCategories,
} from "../../util/category-list";
import {
  premiumMoments,
  trialDay,
  useCustomerInfo,
} from "../../util/premium-moments";
import { trackEvent } from "../../util/vexo-tracking";
import { VexoEvents } from "../../util/vexo-constants";
import ActionRow from "../UI/ActionRow";

type TrialStepProps = {
  navigation: { navigate: (screen: string, params?: object) => void };
};

/** During the free trial: the next thing Premium adds that someone has not tried yet. */
const TrialStep = ({ navigation }: TrialStepProps) => {
  const layout = useLayoutProfile();
  const { isPremium, tripHistory } = useContext(UserContext);
  const { tripCurrency } = useContext(TripContext);
  const { lastCurrency } = useContext(UserContext);
  const trial = trialDay(useCustomerInfo(isPremium));
  const categoryStore = useMemo(() => createCategoryListStore(), []);
  // Looks again at what is done whenever someone comes back to the list.
  const [, setVisits] = useState(0);
  useFocusEffect(useCallback(() => setVisits((visits) => visits + 1), []));
  if (!trial) return null;

  const steps = [
    {
      key: "category",
      labelKey: "paywallStepCategory",
      isDone: ownCategories(categoryStore.getCached() ?? []).length > 0,
      go: () => navigation.navigate("ManageCategory"),
    },
    {
      key: "budget",
      labelKey: "paywallStepBudget",
      isDone: (tripHistory?.length ?? 0) > MAX_TRIPS_NONPREMIUM,
      go: () => navigation.navigate("ManageTrip", { mode: "addAnother" }),
    },
    {
      key: "rate",
      labelKey: "paywallStepRate",
      // Settings has no rate to renew with one currency.
      isDone:
        !lastCurrency ||
        lastCurrency === tripCurrency ||
        premiumMoments().hasNewRate === true,
      go: () => navigation.navigate("Settings"),
    },
  ];
  const next = steps.find(({ isDone }) => !isDone);
  if (!next) return null;

  return (
    <ActionRow
      testID={`trial-step-${next.key}`}
      tier="gradient"
      icon="diamond-outline"
      label={i18n.t(next.labelKey)}
      hint={i18n.t("paywallTrialDay", trial)}
      style={{
        marginBottom: 0,
        marginHorizontal: layout.space(2),
        marginTop: layout.space(2),
      }}
      onPress={() => {
        trackEvent(VexoEvents.TRIAL_STEP_PRESSED, { step: next.key });
        next.go();
      }}
    />
  );
};

export default TrialStep;
