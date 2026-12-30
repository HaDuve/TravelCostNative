import React, { useEffect, useState } from "react";
import type { CustomerInfo } from "react-native-purchases";

import { i18n } from "../../../i18n/i18n";
import safeLogError from "../../../util/error";
import { buyPlan, fetchPlans, type Plan } from "../../../util/paywall";
import { IDEA_TEXT, yearlyForMonthlyMember } from "../../../util/premium-ideas";
import { trackEvent } from "../../../util/vexo-tracking";
import { VexoEvents } from "../../../util/vexo-constants";
import PaywallButton from "../PaywallButton";
import IdeaCard from "./IdeaCard";

/** Idea 6: the yearly plan for someone who pays every month. */
const SwitchToYearly = ({ customerInfo }: { customerInfo: CustomerInfo }) => {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [isBuying, setIsBuying] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    // Without plans there is simply no offer.
    fetchPlans().then(setPlans).catch(safeLogError);
  }, []);

  const offer = yearlyForMonthlyMember(customerInfo, plans);
  if (!offer) return null;
  const { yearly, monthly } = offer;

  const buy = async () => {
    const details = { source: "switch_to_yearly", plan: yearly.kind };
    trackEvent(VexoEvents.PURCHASE_STARTED, details);
    setMessage(null);
    setIsBuying(true);
    try {
      const { outcome } = await buyPlan(yearly);
      if (outcome === "premium") {
        trackEvent(VexoEvents.PACKAGE_PURCHASED, details);
        setMessage(IDEA_TEXT.yearlyDone);
      } else if (outcome === "pending") {
        setMessage(i18n.t("paywallPending"));
      }
    } catch (error) {
      safeLogError(error);
      setMessage(i18n.t("paywallBuyFailed"));
    } finally {
      setIsBuying(false);
    }
  };

  return (
    <IdeaCard
      testID="idea-yearly"
      isInset={false}
      title={IDEA_TEXT.yearlyTitle(yearly.savedPercent)}
      text={message ?? IDEA_TEXT.yearlyText(yearly.price, monthly.price)}
    >
      {message === IDEA_TEXT.yearlyDone ? null : (
        <PaywallButton
          testID="idea-yearly-buy"
          label={IDEA_TEXT.yearlyButton}
          isBusy={isBuying}
          onPress={() => void buy()}
        />
      )}
    </IdeaCard>
  );
};

export default SwitchToYearly;
