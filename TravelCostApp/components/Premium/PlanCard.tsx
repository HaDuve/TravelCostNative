import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import {
  cardStyle,
  Colors,
  Pressed,
  Radius,
  scaled,
  Type,
} from "../../constants/theme";
import { i18n } from "../../i18n/i18n";
import { useLayoutProfile } from "../../store/layout-context";
import type { Plan } from "../../util/paywall";

const LABEL_KEYS = {
  yearly: "paywallYearly",
  monthly: "paywallMonthly",
  lifetime: "paywallLifetime",
} as const;

const PRICE_KEYS = {
  yearly: "paywallPerYear",
  monthly: "paywallPerMonth",
  lifetime: "paywallOnce",
} as const;

/** "€14.99 per year": the amount the App Store charges, with its period. */
export function planPriceText({ kind, price }: Plan): string {
  return i18n.t(PRICE_KEYS[kind], { price });
}

function planTag({ savedPercent, trialDays }: Plan): string | null {
  if (trialDays > 0) return i18n.t("paywallTrialTag", { days: trialDays });
  if (savedPercent) return i18n.t("paywallSave", { percent: savedPercent });
  return null;
}

type PlanCardProps = {
  plan: Plan;
  isSelected: boolean;
  disabled: boolean;
  onSelect: () => void;
};

/** One plan to choose: name, full price, and what speaks for it. */
const PlanCard = ({ plan, isSelected, disabled, onSelect }: PlanCardProps) => {
  const layout = useLayoutProfile();
  const label = i18n.t(LABEL_KEYS[plan.kind]);
  const price = planPriceText(plan);
  const tag = planTag(plan);
  const note = plan.pricePerMonth
    ? i18n.t("paywallPerMonthNote", { price: plan.pricePerMonth })
    : plan.kind === "lifetime"
      ? i18n.t("paywallLifetimeNote")
      : null;

  return (
    <Pressable
      testID={`paywall-plan-${plan.kind}`}
      accessibilityRole="radio"
      accessibilityState={{ checked: isSelected, disabled }}
      accessibilityLabel={[label, price, note, tag].filter(Boolean).join(", ")}
      disabled={disabled}
      style={({ pressed }) => [
        styles.card,
        {
          gap: layout.space(2),
          paddingHorizontal: layout.space(3),
          paddingVertical: layout.space(2),
        },
        isSelected && styles.selected,
        pressed && Pressed.scale,
      ]}
      onPress={() => {
        Haptics.selectionAsync();
        onSelect();
      }}
    >
      <Ionicons
        name={isSelected ? "checkmark-circle" : "ellipse-outline"}
        size={scaled(24)}
        color={isSelected ? Colors.brand : Colors.ink4}
      />
      <View style={styles.texts}>
        <View style={[styles.labelRow, { columnGap: layout.space(1) }]}>
          <Text style={styles.label}>{label}</Text>
          {tag ? (
            <View style={[styles.tag, plan.trialDays > 0 && styles.tagTrial]}>
              <Text style={styles.tagText}>{tag}</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.price}>{price}</Text>
        {note ? <Text style={styles.note}>{note}</Text> : null}
      </View>
    </Pressable>
  );
};

export default PlanCard;

const styles = StyleSheet.create({
  card: {
    ...cardStyle,
    alignItems: "center",
    // Always 2 wide, so choosing a plan moves nothing.
    borderColor: Colors.surface,
    borderWidth: 2,
    flexDirection: "row",
  },
  selected: {
    borderColor: Colors.brand,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  labelRow: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
  },
  label: {
    ...Type.headline,
  },
  // What is saved wears Premium's lime, a free trial the app's own tint.
  tag: {
    backgroundColor: Colors.limeSoft,
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  tagTrial: {
    backgroundColor: Colors.tint,
  },
  tagText: {
    ...Type.captionStrong,
    color: Colors.brand,
  },
  price: {
    ...Type.callout,
    ...Type.numeric,
  },
  note: {
    ...Type.footnote,
    color: Colors.ink3,
  },
});
