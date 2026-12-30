import React, {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import PropTypes from "prop-types";
import type { DateTime } from "luxon";
import * as Haptics from "expo-haptics";
import Purchases, { type CustomerInfo } from "react-native-purchases";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  CACHE_NUM_HOURS,
  MAX_EXPENSES_PERTRIP_NONPREMIUM,
  MAX_TRIPS_NONPREMIUM,
} from "../../confAppConstants";
import { PRIVACY_POLICY_URL, TERMS_OF_USE_URL } from "../../constants/links";
import { GlobalStyles } from "../../constants/styles";
import { i18n } from "../../i18n/i18n";
import { useLayoutProfile } from "../../store/layout-context";
import { UserContext } from "../../store/user-context";
import safeLogError from "../../util/error";
import { MODAL_MAX_WIDTH } from "../../util/modal-frame-layout";
import {
  buyPlan,
  fetchPlans,
  hasPremium,
  type PaywallParams,
  type PaywallSource,
  type Plan,
  type PlanKind,
} from "../../util/paywall";
import {
  IDEA_TEXT,
  ideasState,
  PREMIUM_IDEAS,
  premiumEndedOn,
  saveIdeasState,
  useCustomerInfo,
} from "../../util/premium-ideas";
import { syncTrialReminder, trialEnd } from "../../util/trial-reminder";
import { VexoEvents } from "../../util/vexo-constants";
import { trackEvent } from "../../util/vexo-tracking";
import FeedbackForm from "../FeedbackForm/FeedbackForm";
import ActionRow from "../UI/ActionRow";
import BackgroundGradient from "../UI/BackgroundGradient";
import ModalScreenHeader from "../UI/ModalScreenHeader";
import CloseQuestion from "./ideas/CloseQuestion";
import OwnNumbersCard from "./ideas/OwnNumbersCard";
import WelcomeBackPitch from "./ideas/WelcomeBackPitch";
import PaywallButton from "./PaywallButton";
import PlanCard, { planPriceText } from "./PlanCard";
import PremiumComparison from "./PremiumComparison";
import PremiumWelcome from "./PremiumWelcome";
import TrialTimeline from "./TrialTimeline";

/** A phone on its side, or an iPhone SE of the first generation. */
const LOW_WINDOW_HEIGHT = 600;

const PURCHASE_EVENTS = {
  yearly: VexoEvents.PACKAGE_YEARLY_PURCHASED,
  monthly: VexoEvents.PACKAGE_MONTHLY_PURCHASED,
  lifetime: VexoEvents.PACKAGE_LIFETIME_PURCHASED,
} as const;

/** Someone who ran into a limit reads about that limit first. */
function pitchFor(source: PaywallSource): { title: string; text: string } {
  switch (source) {
    case "budget_limit":
      return {
        title: i18n.t("paywallHeadBudgets", { count: MAX_TRIPS_NONPREMIUM }),
        text: i18n.t("paywallSubBudgets"),
      };
    case "expense_limit":
      return {
        title: i18n.t("paywallHeadExpenses"),
        text: i18n.t("paywallSubExpenses", {
          count: MAX_EXPENSES_PERTRIP_NONPREMIUM,
        }),
      };
    case "custom_categories":
      return {
        title: i18n.t("paywallHeadCategories"),
        text: i18n.t("paywallSubCategories"),
      };
    case "exchange_rate":
      return {
        title: i18n.t("paywallHeadRates"),
        text: i18n.t("paywallSubRates", { hours: CACHE_NUM_HOURS }),
      };
    default: {
      const { goal } = ideasState();
      if (PREMIUM_IDEAS.firstDayGoal && goal) return IDEA_TEXT.goals[goal];
      return {
        title: i18n.t("paywallHeadDefault"),
        text: i18n.t("paywallSubDefault"),
      };
    }
  }
}

type Message = { text: string; isError?: boolean };
type Welcome = { trialEnd: DateTime | null; reminder: DateTime | null };

const PaywallScreen = ({ navigation, route }) => {
  const { source = "settings", next }: PaywallParams = route?.params ?? {};
  const layout = useLayoutProfile();
  const insets = useSafeAreaInsets();
  // Without room for a tall footer, the links scroll with the plans.
  const isLow = useWindowDimensions().height < LOW_WINDOW_HEIGHT;
  const { checkPremium } = useContext(UserContext);
  // null while the App Store is asked, "failed" when it did not answer.
  const [plans, setPlans] = useState<Plan[] | null | "failed">(null);
  const [selectedKind, setSelectedKind] = useState<PlanKind | null>(null);
  const [busy, setBusy] = useState<"buying" | "restoring" | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [welcome, setWelcome] = useState<Welcome | null>(null);
  // Idea 4: the question that comes once on closing.
  const [isAsking, setIsAsking] = useState(false);
  const [isWriting, setIsWriting] = useState(false);
  // Idea 7: set for someone whose Premium has ended.
  const endedOn = premiumEndedOn(useCustomerInfo(PREMIUM_IDEAS.welcomeBack));
  // State is too late for a second tap in the same frame.
  const isBusyRef = useRef(false);

  const loadPlans = useCallback(async () => {
    setPlans(null);
    try {
      const loaded = await fetchPlans();
      setPlans(loaded);
      setSelectedKind((kind) => kind ?? loaded[0].kind);
    } catch (error) {
      safeLogError(error);
      setPlans("failed");
      trackEvent(VexoEvents.PAYWALL_LOAD_FAILED, { source });
    }
  }, [source]);

  useEffect(() => {
    trackEvent(VexoEvents.PAYWALL_VIEWED, { source });
    void loadPlans();
  }, [loadPlans, source]);

  const plan = Array.isArray(plans)
    ? (plans.find(({ kind }) => kind === selectedKind) ?? plans[0])
    : null;

  const say = (text: string, isError = false) => {
    setMessage({ text, isError });
    AccessibilityInfo.announceForAccessibility(text);
  };

  const showWelcome = async (customerInfo: CustomerInfo) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const end = trialEnd(customerInfo);
    setWelcome({ trialEnd: end, reminder: null });
    await checkPremium?.();
    if (!end) return;
    const reminder = await syncTrialReminder(customerInfo, { mayAsk: true });
    setWelcome({ trialEnd: end, reminder });
  };

  /** Runs one purchase or restore at a time. */
  const runExclusively = async (
    kind: "buying" | "restoring",
    action: () => Promise<void>,
  ) => {
    if (isBusyRef.current) return;
    isBusyRef.current = true;
    setMessage(null);
    setBusy(kind);
    try {
      await action();
    } finally {
      isBusyRef.current = false;
      setBusy(null);
    }
  };

  const buy = () =>
    runExclusively("buying", async () => {
      const details = {
        source,
        plan: plan.kind,
        priceString: plan.price,
        hasFreeTrial: plan.trialDays > 0,
      };
      trackEvent(VexoEvents.PURCHASE_STARTED, details);
      try {
        const result = await buyPlan(plan);
        if (result.outcome === "cancelled") {
          trackEvent(VexoEvents.PURCHASE_CANCELLED, details);
        } else if (result.outcome === "pending") {
          trackEvent(VexoEvents.PURCHASE_PENDING, details);
          say(i18n.t("paywallPending"));
        } else if (result.outcome === "inactive") {
          trackEvent(VexoEvents.PURCHASE_FAILED, {
            ...details,
            code: "inactive",
          });
          say(i18n.t("paywallInactive"), true);
        } else {
          const packageType = PURCHASE_EVENTS[plan.kind];
          trackEvent(VexoEvents.PACKAGE_PURCHASED, { ...details, packageType });
          trackEvent(packageType, details);
          if (trialEnd(result.customerInfo)) {
            trackEvent(VexoEvents.TRIAL_STARTED, details);
          }
          void showWelcome(result.customerInfo);
        }
      } catch (error) {
        safeLogError(error);
        trackEvent(VexoEvents.PURCHASE_FAILED, {
          ...details,
          code: error?.code,
        });
        say(i18n.t("paywallBuyFailed"), true);
      }
    });

  const restore = () =>
    runExclusively("restoring", async () => {
      trackEvent(VexoEvents.RESTORE_PURCHASES_PRESSED, { source });
      try {
        const customerInfo = await Purchases.restorePurchases();
        if (hasPremium(customerInfo)) void showWelcome(customerInfo);
        else say(i18n.t("restoreNothing"));
      } catch (error) {
        // Closing Apple's sign-in is an answer, not a failure.
        if (error?.userCancelled) return;
        safeLogError(error);
        say(i18n.t("restoreFailed"), true);
      }
    });

  const close = () => {
    if (isBusyRef.current) return;
    if (
      PREMIUM_IDEAS.closeQuestion &&
      Array.isArray(plans) &&
      !welcome &&
      !ideasState().isCloseAsked
    ) {
      saveIdeasState({ isCloseAsked: true });
      setIsAsking(true);
      return;
    }
    if (!welcome) trackEvent(VexoEvents.PAYWALL_BACK_PRESSED, { source });
    navigation.goBack();
  };

  const goOn = () => {
    if (next) navigation.replace(next.screen, next.params);
    else navigation.goBack();
  };

  const link = (label: string, testID: string, onPress: () => void) => (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      disabled={busy !== null}
      hitSlop={4}
      style={({ pressed }) => [styles.link, pressed && GlobalStyles.pressed]}
      onPress={onPress}
    >
      <Text style={[styles.linkText, { fontSize: layout.type(13) }]}>
        {label}
      </Text>
    </Pressable>
  );

  const pitch = pitchFor(source);
  const smallText = [styles.smallText, { fontSize: layout.type(13) }];

  const plansJSX =
    plans === null ? (
      <ActivityIndicator
        testID="paywall-loading"
        size="large"
        color={GlobalStyles.colors.primary700}
        style={{ margin: layout.space(6) }}
      />
    ) : plans === "failed" ? (
      <View testID="paywall-load-failed" style={{ gap: layout.space(2) }}>
        <Text
          accessibilityRole="alert"
          style={[styles.pitchText, { fontSize: layout.type(16) }]}
        >
          {i18n.t("restoreFailed")}
        </Text>
        <ActionRow
          testID="paywall-retry"
          tier="primary"
          label={i18n.t("retry")}
          icon="refresh-outline"
          showChevron={false}
          onPress={() => void loadPlans()}
        />
      </View>
    ) : (
      <View accessibilityRole="radiogroup" style={{ gap: layout.space(1) }}>
        {plans.map((option) => (
          <PlanCard
            key={option.kind}
            plan={option}
            isSelected={option === plan}
            disabled={busy !== null}
            onSelect={() => {
              setSelectedKind(option.kind);
              setMessage(null);
              trackEvent(VexoEvents.PAYWALL_PLAN_SELECTED, {
                source,
                plan: option.kind,
              });
            }}
          />
        ))}
      </View>
    );

  const linksJSX = (
    <View style={[styles.links, { columnGap: layout.space(3) }]}>
      {link(
        i18n.t("restorePurchases"),
        "paywall-restore",
        () => void restore(),
      )}
      {link(
        i18n.t("paywallToS"),
        "paywall-tos",
        () => void Linking.openURL(TERMS_OF_USE_URL),
      )}
      {link(
        i18n.t("paywallPP"),
        "paywall-privacy",
        () => void Linking.openURL(PRIVACY_POLICY_URL),
      )}
    </View>
  );

  return (
    <BackgroundGradient
      colors={GlobalStyles.gradientColors}
      style={styles.screen}
    >
      <ModalScreenHeader
        title={i18n.t("settingsPremiumMember")}
        leading="close"
        leadingTestID="paywall-close"
        onLeadingPress={close}
      />
      <ScrollView
        testID="paywall-scroll"
        style={styles.screen}
        contentContainerStyle={[
          styles.content,
          {
            gap: layout.space(4),
            paddingHorizontal: layout.space(3),
            paddingBottom: layout.space(4),
          },
        ]}
      >
        {welcome ? (
          <PremiumWelcome {...welcome} />
        ) : isAsking && Array.isArray(plans) ? (
          <CloseQuestion
            plans={plans}
            source={source}
            onPickPlan={(kind) => {
              setSelectedKind(kind);
              setIsAsking(false);
            }}
            onFeedback={() => setIsWriting(true)}
            onLeave={close}
          />
        ) : (
          <>
            {endedOn ? (
              <WelcomeBackPitch endedOn={endedOn} />
            ) : (
              <View style={{ gap: layout.space(1) }}>
                <Text
                  accessibilityRole="header"
                  style={[styles.pitchTitle, { fontSize: layout.type(28) }]}
                >
                  {pitch.title}
                </Text>
                <Text style={[styles.pitchText, { fontSize: layout.type(16) }]}>
                  {pitch.text}
                </Text>
              </View>
            )}
            {PREMIUM_IDEAS.ownNumbers ? <OwnNumbersCard /> : null}
            <PremiumComparison />
            {plansJSX}
            {plan && plan.trialDays > 0 ? <TrialTimeline plan={plan} /> : null}
            {isLow ? linksJSX : null}
          </>
        )}
      </ScrollView>
      {isAsking ? null : (
        <View
          style={[
            styles.footer,
            {
              paddingHorizontal: layout.space(3),
              paddingTop: layout.space(2),
              paddingBottom: Math.max(insets.bottom, layout.space(2)),
            },
          ]}
        >
          <View
            style={[
              styles.footerContent,
              {
                gap: layout.space(1),
                // As wide as the cards above.
                maxWidth: MODAL_MAX_WIDTH - 2 * layout.space(3),
              },
            ]}
          >
            {welcome ? (
              <PaywallButton
                testID="paywall-continue"
                label={i18n.t("continue")}
                onPress={goOn}
              />
            ) : (
              <>
                {message ? (
                  <Text
                    testID="paywall-message"
                    accessibilityRole="alert"
                    style={[
                      styles.message,
                      message.isError && styles.error,
                      { fontSize: layout.type(15) },
                    ]}
                  >
                    {message.text}
                  </Text>
                ) : null}
                {plan ? (
                  <>
                    <PaywallButton
                      testID="paywall-buy"
                      label={
                        plan.trialDays > 0
                          ? i18n.t("paywallTryFree", { days: plan.trialDays })
                          : i18n.t("paywallBuy")
                      }
                      isBusy={busy === "buying"}
                      disabled={busy === "restoring"}
                      onPress={() => void buy()}
                    />
                    <Text testID="paywall-terms" style={smallText}>
                      {plan.kind === "lifetime"
                        ? i18n.t("paywallTermsLifetime", {
                            price: planPriceText(plan),
                          })
                        : i18n.t(
                            plan.trialDays > 0
                              ? "paywallTermsTrial"
                              : "paywallTermsRenew",
                            {
                              days: plan.trialDays,
                              price: planPriceText(plan),
                            },
                          )}
                    </Text>
                  </>
                ) : null}
                {isLow ? null : linksJSX}
              </>
            )}
          </View>
        </View>
      )}
      {isAsking ? (
        <FeedbackForm
          isVisible={isWriting}
          onClose={() => setIsWriting(false)}
        />
      ) : null}
    </BackgroundGradient>
  );
};

export default PaywallScreen;

PaywallScreen.propTypes = {
  navigation: PropTypes.object.isRequired,
  route: PropTypes.object,
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    alignSelf: "center",
    flexGrow: 1,
    maxWidth: MODAL_MAX_WIDTH,
    width: "100%",
  },
  pitchTitle: {
    color: GlobalStyles.colors.primary800,
    fontWeight: "800",
    textAlign: "center",
  },
  pitchText: {
    color: GlobalStyles.colors.textColor,
    textAlign: "center",
  },
  footer: {
    backgroundColor: GlobalStyles.colors.backgroundColor,
    borderTopColor: GlobalStyles.colors.gray500,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerContent: {
    alignSelf: "center",
    width: "100%",
  },
  message: {
    color: GlobalStyles.colors.textColor,
    textAlign: "center",
  },
  error: {
    color: GlobalStyles.colors.error500,
  },
  smallText: {
    color: GlobalStyles.colors.gray700,
    textAlign: "center",
  },
  links: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
  },
  link: {
    justifyContent: "center",
    minHeight: 36,
  },
  linkText: {
    color: GlobalStyles.colors.primary700,
    fontWeight: "600",
  },
});
