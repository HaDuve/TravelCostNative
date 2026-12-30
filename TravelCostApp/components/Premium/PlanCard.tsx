import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { GlobalStyles } from "../../constants/styles";
import { i18n } from "../../i18n/i18n";
import { useLayoutProfile } from "../../store/layout-context";
import { ActionRowTokens } from "../../styles/action-row-tokens";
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
        pressed && ActionRowTokens.press,
      ]}
      onPress={() => {
        Haptics.selectionAsync();
        onSelect();
      }}
    >
      <Ionicons
        name={isSelected ? "checkmark-circle" : "ellipse-outline"}
        size={layout.type(24)}
        color={
          isSelected
            ? GlobalStyles.colors.primary700
            : GlobalStyles.colors.primaryGrayed
        }
      />
      <View style={styles.texts}>
        <View style={[styles.labelRow, { columnGap: layout.space(1) }]}>
          <Text style={[styles.label, { fontSize: layout.type(17) }]}>
            {label}
          </Text>
          {tag ? (
            <View style={styles.tag}>
              <Text style={[styles.tagText, { fontSize: layout.type(13) }]}>
                {tag}
              </Text>
            </View>
          ) : null}
        </View>
        <Text style={[styles.price, { fontSize: layout.type(16) }]}>
          {price}
        </Text>
        {note ? (
          <Text style={[styles.note, { fontSize: layout.type(13) }]}>
            {note}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
};

export default PlanCard;

const styles = StyleSheet.create({
  card: {
    alignItems: "center",
    backgroundColor: ActionRowTokens.surface,
    // Always 2 wide, so choosing a plan moves nothing.
    borderColor: GlobalStyles.colors.gray500,
    borderRadius: ActionRowTokens.borderRadius,
    borderWidth: 2,
    flexDirection: "row",
  },
  selected: {
    borderColor: GlobalStyles.colors.primary700,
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
    color: GlobalStyles.colors.textColor,
    fontWeight: "700",
  },
  tag: {
    backgroundColor: GlobalStyles.colors.primary50,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  tagText: {
    color: GlobalStyles.colors.primary800,
    fontWeight: "700",
  },
  price: {
    color: GlobalStyles.colors.textColor,
  },
  note: {
    color: GlobalStyles.colors.gray700,
  },
});
