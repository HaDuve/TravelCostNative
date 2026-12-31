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
import { cardStyle, Colors, scaled, Type } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";
import { useLayoutProfile } from "../../store/layout-context";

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

  const renderCell = (cell: Cell, isPremium: boolean) => {
    const known = CELL_ICONS[cell as keyof typeof CELL_ICONS];
    if (known) {
      return (
        <Ionicons
          name={known.icon}
          size={scaled(20)}
          color={isPremium ? Colors.brand : Colors.ink3}
        />
      );
    }
    return (
      <Text
        style={[
          styles.cellText,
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
        styles.card,
        {
          paddingHorizontal: layout.space(3),
          paddingVertical: layout.space(1),
        },
      ]}
    >
      <View style={styles.row} importantForAccessibility="no-hide-descendants">
        <View style={styles.labelCell} />
        <View style={styles.freeCell}>
          <Text style={[styles.head, styles.freeHead]}>
            {i18n.t("paywallFree")}
          </Text>
        </View>
        <View style={styles.premiumCell}>
          <Text style={[styles.head, styles.premiumHead]}>Premium</Text>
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
          <Text style={[styles.labelCell, styles.label]}>{label}</Text>
          <View style={styles.freeCell}>{renderCell(free, false)}</View>
          <View style={styles.premiumCell}>{renderCell(premium, true)}</View>
        </View>
      ))}
    </View>
  );
};

export default PremiumComparison;

const styles = StyleSheet.create({
  card: {
    ...cardStyle,
  },
  row: {
    alignItems: "center",
    flexDirection: "row",
    paddingVertical: 4,
  },
  divider: {
    borderTopColor: Colors.line,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  labelCell: {
    flex: 1,
    paddingRight: 8,
  },
  label: {
    ...Type.subhead,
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
    ...Type.footnoteStrong,
  },
  freeHead: {
    color: Colors.ink3,
  },
  premiumHead: {
    color: Colors.brand,
  },
  cellText: {
    ...Type.subhead,
    ...Type.numeric,
    textAlign: "center",
  },
  freeText: {
    color: Colors.ink3,
  },
  premiumText: {
    color: Colors.brand,
    fontWeight: "600",
  },
});
