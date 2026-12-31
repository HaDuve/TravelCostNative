import React, { memo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { Colors, Type } from "../../constants/theme";
import { useLayoutProfile } from "../../store/layout-context";
import { expenseListMetrics } from "../../styles/expense-list-row-layout-tokens";
import { formatExpenseWithCurrency } from "../../util/string";

/**
 * Caption above a group of Expenses ("Today", "Friday 27.11", "This morning",
 * "October 2026"), with the group's period spend right-aligned in the Trip
 * currency. Label and amount never wrap. The height is fixed: the list's
 * scroll offset math (`getItemLayout`) relies on it.
 * Not pressable or swipeable; announced as a header to screen readers,
 * including the amount.
 */
function ExpenseListSectionHeader({
  label,
  total,
  currency,
}: {
  label: string;
  total?: number;
  currency?: string;
}) {
  const metrics = expenseListMetrics(useLayoutProfile());
  const amount =
    total === undefined ? "" : formatExpenseWithCurrency(total, currency);
  return (
    <View
      style={[
        styles.container,
        {
          height: metrics.headerHeight,
          // more room above than below, so the caption reads as part of the
          // group under it
          paddingBottom: metrics.headerPaddingBottom,
          // the caption lines up with the text inside the cards
          paddingLeft: metrics.paddingLeft + 4,
          paddingRight: metrics.paddingRight + 4,
        },
      ]}
    >
      <Text
        accessibilityRole="header"
        accessibilityLabel={amount ? `${label}, ${amount}` : label}
        maxFontSizeMultiplier={1.2}
        numberOfLines={1}
        style={styles.label}
      >
        {label}
      </Text>
      {!!amount && (
        <Text
          accessible={false}
          importantForAccessibility="no"
          maxFontSizeMultiplier={1.2}
          numberOfLines={1}
          style={styles.amount}
        >
          {amount}
        </Text>
      )}
    </View>
  );
}

export default memo(ExpenseListSectionHeader);

const styles = StyleSheet.create({
  container: {
    width: "100%",
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    backgroundColor: Colors.canvas,
  },
  amount: {
    ...Type.footnoteStrong,
    ...Type.numeric,
    color: Colors.ink2,
    flexShrink: 0,
    marginLeft: 8,
  },
  label: {
    ...Type.footnoteStrong,
    flexShrink: 1,
    // ink2 on the canvas is about 5.8:1 (WCAG AA needs 4.5:1)
    color: Colors.ink2,
  },
});
