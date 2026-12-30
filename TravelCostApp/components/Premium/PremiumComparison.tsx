import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import {
  CACHE_NUM_HOURS,
  MAX_EXPENSES_PERTRIP_NONPREMIUM,
  MAX_OWN_CATEGORIES_NONPREMIUM,
  MAX_TRAVELLERS_NONPREMIUM,
  MAX_TRIPS_NONPREMIUM,
} from "../../confAppConstants";
import { GlobalStyles } from "../../constants/styles";
import { i18n } from "../../i18n/i18n";
import { useLayoutProfile } from "../../store/layout-context";
import { actionRowCardShell } from "../../styles/action-row-tokens";

type Cell = string | "unlimited";

const CELL_ICONS = {
  unlimited: { icon: "infinite", labelKey: "paywallUnlimited" },
} as const;

/** What stays free and what Premium adds, with the limits the app really applies. */
const PremiumComparison = () => {
  const layout = useLayoutProfile();
  const rows: { label: string; free: Cell; premium: Cell }[] = [
    {
      label: i18n.t("paywallRowBudgets"),
      free: String(MAX_TRIPS_NONPREMIUM),
      premium: "unlimited",
    },
    {
      label: i18n.t("paywallRowNomads"),
      free: String(MAX_TRAVELLERS_NONPREMIUM),
      premium: "unlimited",
    },
    {
      label: i18n.t("paywallRowExpenses"),
      free: String(MAX_EXPENSES_PERTRIP_NONPREMIUM),
      premium: "unlimited",
    },
    {
      label: i18n.t("paywallRowCategories"),
      free: String(MAX_OWN_CATEGORIES_NONPREMIUM),
      premium: "unlimited",
    },
    {
      label: i18n.t("paywallRowRates"),
      free: i18n.t("paywallRatesFree", { hours: CACHE_NUM_HOURS }),
      premium: i18n.t("paywallRatesPremium"),
    },
  ];
  const textSize = { fontSize: layout.type(15) };
  const headSize = { fontSize: layout.type(13) };

  const renderCell = (cell: Cell, isPremium: boolean) => {
    const known = CELL_ICONS[cell as keyof typeof CELL_ICONS];
    if (known) {
      return (
        <Ionicons
          name={known.icon}
          size={layout.type(20)}
          color={
            isPremium
              ? GlobalStyles.colors.primary700
              : GlobalStyles.colors.gray700
          }
        />
      );
    }
    return (
      <Text
        style={[
          styles.cellText,
          textSize,
          isPremium ? styles.premiumText : styles.freeText,
        ]}
      >
        {cell}
      </Text>
    );
  };
  const spoken = (cell: Cell) => {
    const known = CELL_ICONS[cell as keyof typeof CELL_ICONS];
    return known ? i18n.t(known.labelKey) : cell;
  };

  return (
    <View
      testID="paywall-comparison"
      style={[
        actionRowCardShell,
        {
          paddingHorizontal: layout.space(3),
          paddingVertical: layout.space(1),
        },
      ]}
    >
      <View style={styles.row} importantForAccessibility="no-hide-descendants">
        <View style={styles.labelCell} />
        <View style={styles.freeCell}>
          <Text style={[styles.freeText, styles.head, headSize]}>
            {i18n.t("paywallFree")}
          </Text>
        </View>
        <View style={styles.premiumCell}>
          <Text style={[styles.premiumText, styles.head, headSize]}>
            Premium
          </Text>
        </View>
      </View>
      {rows.map(({ label, free, premium }) => (
        <View
          key={label}
          accessible
          accessibilityLabel={`${label}. ${i18n.t("paywallFree")}: ${spoken(
            free,
          )}. Premium: ${spoken(premium)}.`}
          style={[styles.row, styles.divider, { minHeight: layout.space(5) }]}
        >
          <Text style={[styles.labelCell, styles.label, textSize]}>
            {label}
          </Text>
          <View style={styles.freeCell}>{renderCell(free, false)}</View>
          <View style={styles.premiumCell}>{renderCell(premium, true)}</View>
        </View>
      ))}
    </View>
  );
};

export default PremiumComparison;

const styles = StyleSheet.create({
  row: {
    alignItems: "center",
    flexDirection: "row",
    paddingVertical: 4,
  },
  divider: {
    borderTopColor: GlobalStyles.colors.gray500,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  labelCell: {
    flex: 1,
    paddingRight: 8,
  },
  label: {
    color: GlobalStyles.colors.textColor,
  },
  freeCell: {
    alignItems: "center",
    width: "24%",
  },
  premiumCell: {
    alignItems: "center",
    width: "27%",
  },
  head: {
    fontWeight: "700",
  },
  cellText: {
    textAlign: "center",
  },
  freeText: {
    color: GlobalStyles.colors.gray700,
  },
  premiumText: {
    color: GlobalStyles.colors.primary700,
    fontWeight: "700",
  },
});
