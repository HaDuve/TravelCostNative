import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import {
  MAX_EXPENSES_PERTRIP_NONPREMIUM,
  MAX_TRIPS_NONPREMIUM,
} from "../../../confAppConstants";
import { GlobalStyles } from "../../../constants/styles";
import { useLayoutProfile } from "../../../store/layout-context";
import type { Plan, PlanKind } from "../../../util/paywall";
import { IDEA_TEXT } from "../../../util/premium-ideas";
import { trackEvent } from "../../../util/vexo-tracking";
import { VexoEvents } from "../../../util/vexo-constants";
import ActionRow from "../../UI/ActionRow";
import { planPriceText } from "../PlanCard";
import PaywallButton from "../PaywallButton";

type Reason = "price" | "subscription" | "notYet" | "missing";

type CloseQuestionProps = {
  plans: Plan[];
  source: string;
  onPickPlan: (kind: PlanKind) => void;
  onFeedback: () => void;
  onLeave: () => void;
};

/** Idea 4: asks once why someone closes the Premium page, and answers that reason. */
const CloseQuestion = ({
  plans,
  source,
  onPickPlan,
  onFeedback,
  onLeave,
}: CloseQuestionProps) => {
  const layout = useLayoutProfile();
  const [reason, setReason] = useState<Reason | null>(null);
  const monthly = plans.find(({ kind }) => kind === "monthly");
  const lifetime = plans.find(({ kind }) => kind === "lifetime");

  const reasons: {
    key: Reason;
    label: string;
    icon:
      | "pricetag-outline"
      | "repeat-outline"
      | "time-outline"
      | "chatbubble-outline";
  }[] = [
    { key: "price", label: "It costs too much", icon: "pricetag-outline" },
    {
      key: "subscription",
      label: "I don't want a subscription",
      icon: "repeat-outline",
    },
    { key: "notYet", label: "I don't need it yet", icon: "time-outline" },
    {
      key: "missing",
      label: "Something is missing",
      icon: "chatbubble-outline",
    },
  ];

  const answers: Record<
    Reason,
    { title: string; text: string; button?: string; onPress?: () => void }
  > = {
    price: {
      title: "Start small",
      text: monthly
        ? `${
            monthly.trialDays > 0 ? `${monthly.trialDays} days free, then ` : ""
          }${planPriceText(monthly)}. You can stop any time.`
        : "",
      button: monthly && "Look at monthly",
      onPress: () => onPickPlan("monthly"),
    },
    subscription: {
      title: "Then pay once",
      text: lifetime
        ? `${planPriceText(lifetime)}, and Premium is yours. Nothing renews.`
        : "",
      button: lifetime && "Look at lifetime",
      onPress: () => onPickPlan("lifetime"),
    },
    notYet: {
      title: "Good, stay free",
      text: `${MAX_TRIPS_NONPREMIUM} budgets with ${MAX_EXPENSES_PERTRIP_NONPREMIUM} expenses each cost you nothing, for as long as you like.`,
    },
    missing: {
      title: "Tell me what",
      text: "I build this app myself and read every message. Hannes",
      button: "Write a message",
      onPress: onFeedback,
    },
  };
  const answer = reason && answers[reason];

  return (
    <View
      testID="idea-close-question"
      style={[styles.container, { gap: layout.space(2) }]}
    >
      <Text
        accessibilityRole="header"
        style={[styles.title, { fontSize: layout.type(28) }]}
      >
        {answer ? answer.title : IDEA_TEXT.closeQuestion}
      </Text>
      <Text style={[styles.text, { fontSize: layout.type(17) }]}>
        {answer ? answer.text : IDEA_TEXT.closeHint}
      </Text>
      {answer ? (
        <>
          {answer.button ? (
            <PaywallButton
              testID="idea-close-accept"
              label={answer.button}
              onPress={answer.onPress}
            />
          ) : null}
          <ActionRow
            testID="idea-close-leave"
            label="Continue for free"
            showChevron={false}
            onPress={onLeave}
          />
        </>
      ) : (
        reasons.map(({ key, label, icon }) => (
          <ActionRow
            key={key}
            testID={`idea-close-${key}`}
            label={label}
            icon={icon}
            style={{ marginBottom: 0 }}
            onPress={() => {
              trackEvent(VexoEvents.PAYWALL_CLOSE_REASON, {
                source,
                reason: key,
              });
              setReason(key);
            }}
          />
        ))
      )}
    </View>
  );
};

export default CloseQuestion;

const styles = StyleSheet.create({
  container: {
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
