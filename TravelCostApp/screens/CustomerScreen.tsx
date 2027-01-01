import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  type NavigationProp,
  type ParamListBase,
  useNavigation,
} from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import Purchases, { CustomerInfo } from "react-native-purchases";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import PremiumBackdrop from "../components/Premium/PremiumBackdrop";
import ActionRow from "../components/UI/ActionRow";
import EmptyState from "../components/UI/EmptyState";
import ModalScreenHeader from "../components/UI/ModalScreenHeader";
import {
  cardStyle,
  Colors,
  Elevation,
  scaled,
  Type,
} from "../constants/theme";
import { i18n } from "../i18n/i18n";
import { useLayoutProfile } from "../store/layout-context";
import { MODAL_MAX_WIDTH } from "../util/modal-frame-layout";
import { openPaywall } from "../util/paywall";
import {
  buildPremiumStatusViewModel,
  PREMIUM_STATUS_FEATURE_KEYS,
} from "../util/premium-status";
import { VexoEvents } from "../util/vexo-constants";
import { trackEvent } from "../util/vexo-tracking";

const HANNES_PHOTO = require("../assets/hannes-premium.jpg");

const MARK = scaled(72);
const PORTRAIT = scaled(56);

/** Premium for someone who has it: since when, until when, and what it unlocks. */
const CustomerScreen = () => {
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const layout = useLayoutProfile();
  const insets = useSafeAreaInsets();
  const [customerInfo, setCustomerInfo] = useState<CustomerInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const info = await Purchases.getCustomerInfo();
      setCustomerInfo(info);
      setLoadFailed(false);
      trackEvent(VexoEvents.CUSTOMER_SCREEN_PRESSED);
    } catch (e) {
      setCustomerInfo(null);
      setLoadFailed(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const status = buildPremiumStatusViewModel(customerInfo);

  const openManageSubscription = () => {
    if (!status.managementURL) return;
    Linking.openURL(status.managementURL).catch(() => {});
  };

  const periodLabelKey =
    status.periodKind === "expiring"
      ? "premiumStatusExpiresOn"
      : "premiumStatusRenewsOn";

  const details = [
    status.memberSinceLabel && {
      label: i18n.t("premiumStatusMemberSince"),
      value: status.memberSinceLabel,
    },
    status.periodKind === "lifetime"
      ? {
          label: i18n.t("paywallLifetime"),
          value: i18n.t("premiumStatusNeverExpires"),
        }
      : status.periodDateLabel && {
          label: i18n.t(periodLabelKey),
          value: status.periodDateLabel,
        },
  ].filter(Boolean) as { label: string; value: string }[];

  const hero = (
    icon: React.ComponentProps<typeof Ionicons>["name"],
    title: string,
    text: string,
    isOn: boolean,
  ) => (
    <View style={[styles.hero, { gap: layout.space(1) }]}>
      <View
        style={[
          styles.mark,
          isOn ? styles.markOn : styles.markOff,
          { marginBottom: layout.space(2) },
        ]}
      >
        <Ionicons
          name={icon}
          size={scaled(34)}
          color={isOn ? Colors.onBrand : Colors.brand}
        />
      </View>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <Text style={styles.subtitle}>{text}</Text>
    </View>
  );

  return (
    <PremiumBackdrop>
      <ModalScreenHeader
        title={i18n.t("settingsPremiumMember")}
        leading="back"
        leadingTestID="premium-status-back"
        onLeadingPress={() => navigation.goBack()}
        // the lime of the backdrop runs on below the header
        fadeColor={null}
      />
      <ScrollView
        testID="premium-status-scroll"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          {
            gap: layout.space(4),
            paddingHorizontal: layout.space(3),
            paddingTop: layout.space(3),
            paddingBottom: insets.bottom + layout.space(5),
          },
        ]}
      >
        {isLoading ? (
          <ActivityIndicator
            testID="premium-status-loading"
            size="large"
            color={Colors.brand2}
            style={{ marginVertical: layout.space(7) }}
          />
        ) : loadFailed ? (
          <EmptyState
            testID="premium-status-load-failed"
            icon="cloud-offline-outline"
            text={i18n.t("premiumStatusLoadError")}
          >
            <ActionRow
              testID="premium-status-retry"
              tier="secondary"
              label={i18n.t("retry")}
              icon="refresh-outline"
              showChevron={false}
              onPress={() => void load()}
            />
          </EmptyState>
        ) : !status.isPremium ? (
          <>
            {hero(
              "diamond-outline",
              i18n.t("premiumNomadInactive"),
              i18n.t("settingsPremiumHint"),
              false,
            )}
            <ActionRow
              testID="premium-status-buy"
              tier="gradient"
              label={i18n.t("becomePremium")}
              icon="diamond-outline"
              style={styles.action}
              onPress={() => openPaywall(navigation, "premium_status")}
            />
          </>
        ) : (
          <>
            {hero(
              "diamond",
              i18n.t("premiumStatusTitle"),
              i18n.t("premiumStatusSubtitle"),
              true,
            )}

            {details.length > 0 && (
              <View testID="premium-status-details" style={styles.card}>
                {details.map(({ label, value }, index) => (
                  <View
                    key={label}
                    accessible
                    style={[
                      styles.detail,
                      { paddingHorizontal: layout.space(3) },
                      index > 0 && styles.divided,
                    ]}
                  >
                    <Text style={styles.detailLabel}>{label}</Text>
                    <Text style={styles.detailValue}>{value}</Text>
                  </View>
                ))}
              </View>
            )}

            <View
              style={[
                styles.card,
                { gap: layout.space(2), padding: layout.space(3) },
              ]}
            >
              <Text accessibilityRole="header" style={styles.cardTitle}>
                {i18n.t("premiumStatusFeaturesTitle")}
              </Text>
              {PREMIUM_STATUS_FEATURE_KEYS.map((featureKey) => (
                <View key={featureKey} style={styles.feature}>
                  <Ionicons
                    name="checkmark-circle"
                    size={scaled(22)}
                    color={Colors.brand2}
                  />
                  <Text style={styles.featureText}>{i18n.t(featureKey)}</Text>
                </View>
              ))}
            </View>

            <View
              style={[
                styles.card,
                styles.note,
                { gap: layout.space(2), padding: layout.space(3) },
              ]}
            >
              <Image
                source={HANNES_PHOTO}
                accessibilityIgnoresInvertColors
                style={styles.portrait}
                accessibilityLabel={i18n.t("premiumStatusPersonalSignature")}
              />
              <View style={styles.noteTexts}>
                <Text style={styles.noteText}>
                  {i18n.t("premiumStatusPersonalNote")}
                </Text>
                <Text style={styles.signature}>
                  — {i18n.t("premiumStatusPersonalSignature")}
                </Text>
              </View>
            </View>

            {status.managementURL ? (
              <ActionRow
                testID="premium-manage-subscription"
                tier="secondary"
                label={i18n.t("premiumStatusManageSubscription")}
                hint={i18n.t("premiumStatusManageHint")}
                icon="card-outline"
                style={styles.action}
                onPress={openManageSubscription}
              />
            ) : null}
          </>
        )}
      </ScrollView>
    </PremiumBackdrop>
  );
};

export default CustomerScreen;

const styles = StyleSheet.create({
  content: {
    alignSelf: "center",
    flexGrow: 1,
    maxWidth: MODAL_MAX_WIDTH,
    width: "100%",
  },
  hero: {
    alignItems: "center",
  },
  mark: {
    alignItems: "center",
    justifyContent: "center",
    width: MARK,
    height: MARK,
    borderRadius: MARK / 2,
  },
  markOn: {
    backgroundColor: Colors.brand,
    ...Elevation.floating,
  },
  markOff: {
    backgroundColor: Colors.surface,
    ...Elevation.card,
  },
  title: {
    ...Type.title1,
    color: Colors.brand,
    textAlign: "center",
  },
  subtitle: {
    ...Type.callout,
    color: Colors.ink2,
    textAlign: "center",
    maxWidth: 360,
  },
  card: {
    ...cardStyle,
  },
  cardTitle: {
    ...Type.headline,
  },
  detail: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: scaled(52),
    paddingVertical: 12,
  },
  divided: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.line,
  },
  detailLabel: {
    ...Type.callout,
    flexShrink: 1,
  },
  detailValue: {
    ...Type.callout,
    ...Type.numeric,
    color: Colors.ink2,
    textAlign: "right",
  },
  feature: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  featureText: {
    ...Type.callout,
    flex: 1,
  },
  note: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  portrait: {
    width: PORTRAIT,
    height: PORTRAIT,
    borderRadius: PORTRAIT / 2,
    borderWidth: 2,
    borderColor: Colors.tint2,
  },
  noteTexts: {
    flex: 1,
    gap: 8,
  },
  noteText: {
    ...Type.subhead,
    color: Colors.ink2,
    lineHeight: scaled(21),
  },
  signature: {
    ...Type.subheadStrong,
    color: Colors.brand,
  },
  action: {
    marginBottom: 0,
  },
});
