import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn } from "react-native-reanimated";

import { cardStyle, Colors, scaled, Type } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";
import { useLayoutProfile } from "../../store/layout-context";
import safeLogError from "../../util/error";
import { fetchTips, giveTip, type Tip } from "../../util/tips";
import { VexoEvents } from "../../util/vexo-constants";
import { trackEvent } from "../../util/vexo-tracking";
import TipButton from "./TipButton";

type Answer = "thanks" | "pending" | "failed";

/**
 * Three tips to choose from. Renders nothing until the App Store names a price,
 * so the card never flashes by before Apple approved the tips, or offline.
 */
const TipJar = () => {
  const layout = useLayoutProfile();
  const { fontScale } = useWindowDimensions();
  const [tips, setTips] = useState<Tip[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  // State is too late for a second tap in the same frame.
  const isBuying = useRef(false);

  useEffect(() => {
    fetchTips().then(setTips).catch(safeLogError);
  }, []);

  const give = async (tip: Tip) => {
    if (isBuying.current) return;
    isBuying.current = true;
    trackEvent(VexoEvents.TIP_PRESSED, { tip: tip.id });
    setAnswer(null);
    setBusyId(tip.id);
    try {
      const outcome = await giveTip(tip);
      if (outcome === "thanks") {
        trackEvent(VexoEvents.TIP_GIVEN, { tip: tip.id });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      setAnswer(outcome === "cancelled" ? null : outcome);
    } catch (error) {
      safeLogError(error);
      setAnswer("failed");
    } finally {
      isBuying.current = false;
      setBusyId(null);
    }
  };

  if (tips.length === 0) return null;

  const isThanks = answer === "thanks";
  const isStacked = fontScale >= 1.4;

  return (
    <Animated.View
      testID="about-me-tips"
      entering={FadeIn.duration(300)}
      style={[styles.card, { gap: layout.space(1), padding: layout.space(4) }]}
    >
      <Text accessibilityRole="header" style={styles.title}>
        {i18n.t(isThanks ? "aboutMeTipThanksTitle" : "aboutMeTipTitle")}
      </Text>
      <Text
        testID={isThanks ? "about-me-thanks" : undefined}
        accessibilityRole={isThanks ? "alert" : undefined}
        style={styles.text}
      >
        {i18n.t(isThanks ? "aboutMeTipThanks" : "aboutMeTipText")}
      </Text>

      <View
        style={[
          isStacked ? null : styles.row,
          { gap: layout.space(1), marginTop: layout.space(1) },
        ]}
      >
        {tips.map((tip) => (
          <TipButton
            key={tip.id}
            testID={`about-me-tip-${tip.id}`}
            label={i18n.t(tip.labelKey)}
            icon={tip.icon}
            price={tip.product.priceString}
            isStacked={isStacked}
            isBusy={busyId === tip.id}
            disabled={busyId !== null}
            onPress={() => give(tip)}
          />
        ))}
      </View>

      {answer && !isThanks ? (
        <Text
          testID="about-me-tip-message"
          accessibilityRole="alert"
          style={[styles.message, answer === "failed" && styles.error]}
        >
          {i18n.t(
            answer === "pending" ? "aboutMeTipPending" : "aboutMeTipFailed",
          )}
        </Text>
      ) : null}
    </Animated.View>
  );
};

export default TipJar;

const styles = StyleSheet.create({
  card: {
    ...cardStyle,
  },
  title: {
    ...Type.title3,
  },
  text: {
    ...Type.callout,
    color: Colors.ink2,
    lineHeight: scaled(23),
  },
  message: {
    ...Type.subhead,
    color: Colors.ink2,
  },
  error: {
    color: Colors.negativeText,
  },
  row: {
    flexDirection: "row",
  },
});
