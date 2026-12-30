import React, { useState } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import type { Ionicons } from "@expo/vector-icons";

import { GlobalStyles } from "../../constants/styles";
import { i18n } from "../../i18n/i18n";
import { useLayoutProfile } from "../../store/layout-context";
import { MODAL_MAX_WIDTH } from "../../util/modal-frame-layout";
import type { PaywallSource, Plan } from "../../util/paywall";
import { trackEvent } from "../../util/vexo-tracking";
import { VexoEvents } from "../../util/vexo-constants";
import FeedbackForm from "../FeedbackForm/FeedbackForm";
import ActionRow from "../UI/ActionRow";

/** The plans that answer a reason. */
export type SuggestedPlan = "monthly" | "lifetime";

type CloseQuestionProps = {
  plans: Plan[];
  source: PaywallSource;
  onSuggest: (kind: SuggestedPlan) => void;
  onLeave: () => void;
};

type Reason = {
  key: "price" | "subscription" | "not_yet" | "missing";
  icon: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  /** What the reason is answered with. */
  answer: () => void;
};

/** Why someone closes the Premium page, asked once. Every answer is one tap: a plan that fits, a message, or out. */
const CloseQuestion = ({
  plans,
  source,
  onSuggest,
  onLeave,
}: CloseQuestionProps) => {
  const layout = useLayoutProfile();
  const [isWriting, setIsWriting] = useState(false);
  const hasPlan = (kind: SuggestedPlan) =>
    plans.some((plan) => plan.kind === kind);

  const reasons: Reason[] = [
    {
      key: "price",
      icon: "pricetag-outline",
      label: i18n.t("paywallAskPrice"),
      answer: () => (hasPlan("monthly") ? onSuggest("monthly") : onLeave()),
    },
    {
      key: "subscription",
      icon: "repeat-outline",
      label: i18n.t("paywallAskSubscription"),
      answer: () => (hasPlan("lifetime") ? onSuggest("lifetime") : onLeave()),
    },
    {
      key: "not_yet",
      icon: "time-outline",
      label: i18n.t("paywallAskNotYet"),
      answer: onLeave,
    },
    {
      key: "missing",
      icon: "chatbubble-outline",
      label: i18n.t("paywallAskMissing"),
      answer: () => setIsWriting(true),
    },
  ];

  return (
    <>
      <ScrollView
        testID="paywall-close-question"
        style={styles.screen}
        contentContainerStyle={[
          styles.content,
          {
            gap: layout.space(1),
            paddingBottom: layout.space(4),
            paddingHorizontal: layout.space(3),
          },
        ]}
      >
        <Text
          accessibilityRole="header"
          style={[styles.title, { fontSize: layout.type(28) }]}
        >
          {i18n.t("paywallAskTitle")}
        </Text>
        <Text
          style={[
            styles.text,
            { fontSize: layout.type(16), marginBottom: layout.space(2) },
          ]}
        >
          {i18n.t("paywallAskHint")}
        </Text>
        {reasons.map(({ key, icon, label, answer }) => (
          <ActionRow
            key={key}
            testID={`paywall-reason-${key}`}
            label={label}
            icon={icon}
            showChevron={false}
            style={{ marginBottom: 0 }}
            onPress={() => {
              trackEvent(VexoEvents.PAYWALL_CLOSE_REASON, {
                source,
                reason: key,
              });
              answer();
            }}
          />
        ))}
      </ScrollView>
      {/* Its thank-you is a toast, which only shows once this sheet is gone. */}
      <FeedbackForm isVisible={isWriting} onClose={onLeave} />
    </>
  );
};

export default CloseQuestion;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    alignSelf: "center",
    maxWidth: MODAL_MAX_WIDTH,
    width: "100%",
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
