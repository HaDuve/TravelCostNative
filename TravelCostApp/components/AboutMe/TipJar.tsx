import React, { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import * as Haptics from "expo-haptics";

import { GlobalStyles } from "../../constants/styles";
import { i18n } from "../../i18n/i18n";
import { useLayoutProfile } from "../../store/layout-context";
import { actionRowCardShell } from "../../styles/action-row-tokens";
import safeLogError from "../../util/error";
import { fetchTips, giveTip, TIPS, type Tip } from "../../util/tips";
import { VexoEvents } from "../../util/vexo-constants";
import { trackEvent } from "../../util/vexo-tracking";
import ActionRow from "../UI/ActionRow";
import TipButton from "./TipButton";

type LoadState = "loading" | "ready" | "failed";
type Answer = "thanks" | "pending" | "failed";

/** Three tips to choose from. Renders nothing while the App Store sells none. */
const TipJar = () => {
  const layout = useLayoutProfile();
  const { fontScale } = useWindowDimensions();
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [tips, setTips] = useState<Tip[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  // State is too late for a second tap in the same frame.
  const isBuying = useRef(false);

  const load = useCallback(async () => {
    setLoadState("loading");
    try {
      setTips(await fetchTips());
      setLoadState("ready");
    } catch (error) {
      safeLogError(error);
      setLoadState("failed");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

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

  if (loadState === "ready" && tips.length === 0) return null;

  const isThanks = answer === "thanks";
  const isStacked = fontScale >= 1.4;
  const textStyle = [
    styles.text,
    { fontSize: layout.type(16), lineHeight: layout.type(23) },
  ];

  return (
    <View
      testID="about-me-tips"
      style={[
        actionRowCardShell,
        { gap: layout.space(1), padding: layout.space(4) },
      ]}
    >
      <Text
        accessibilityRole="header"
        style={[styles.title, { fontSize: layout.type(20) }]}
      >
        {i18n.t(isThanks ? "aboutMeTipThanksTitle" : "aboutMeTipTitle")}
      </Text>
      <Text
        testID={isThanks ? "about-me-thanks" : undefined}
        accessibilityRole={isThanks ? "alert" : undefined}
        style={textStyle}
      >
        {i18n.t(isThanks ? "aboutMeTipThanks" : "aboutMeTipText")}
      </Text>

      {loadState === "failed" ? (
        <>
          <Text
            testID="about-me-tips-failed"
            accessibilityRole="alert"
            style={[styles.text, styles.error, { fontSize: layout.type(14) }]}
          >
            {i18n.t("aboutMeTipsLoadFailed")}
          </Text>
          <ActionRow
            testID="about-me-tips-retry"
            label={i18n.t("retry")}
            icon="refresh-outline"
            showChevron={false}
            onPress={load}
            style={styles.retry}
          />
        </>
      ) : (
        <View
          style={[
            isStacked ? null : styles.row,
            { gap: layout.space(1), marginTop: layout.space(1) },
          ]}
        >
          {loadState === "loading"
            ? TIPS.map((tip) => (
                <TipButton
                  key={tip.id}
                  label={i18n.t(tip.labelKey)}
                  icon={tip.icon}
                  isStacked={isStacked}
                  disabled
                  onPress={() => undefined}
                />
              ))
            : tips.map((tip) => (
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
      )}

      {answer && !isThanks ? (
        <Text
          testID="about-me-tip-message"
          accessibilityRole="alert"
          style={[
            styles.text,
            answer === "failed" && styles.error,
            { fontSize: layout.type(14) },
          ]}
        >
          {i18n.t(
            answer === "pending" ? "aboutMeTipPending" : "aboutMeTipFailed",
          )}
        </Text>
      ) : null}
    </View>
  );
};

export default TipJar;

const styles = StyleSheet.create({
  title: {
    color: GlobalStyles.colors.primary800,
    fontWeight: "700",
  },
  text: {
    color: GlobalStyles.colors.textColor,
  },
  error: {
    color: GlobalStyles.colors.error500,
  },
  retry: {
    marginBottom: 0,
  },
  row: {
    flexDirection: "row",
  },
});
