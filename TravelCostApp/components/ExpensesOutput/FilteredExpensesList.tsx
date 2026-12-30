import React, { useCallback, useContext, useMemo } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import * as Haptics from "expo-haptics";

import ExpenseListRow from "./ExpenseListRow";
import ExpenseListSectionHeader from "./ExpenseListSectionHeader";
import { isShadowExpense } from "./ExpenseListUtil";
import { useExpenseListEntries } from "../../hooks/useExpenseListEntries";
import { useLayoutProfile } from "../../store/layout-context";
import { TripContext } from "../../store/trip-context";
import { GlobalStyles } from "../../constants/styles";
import { groupingPeriodFor } from "../../util/expense-list-sections";
import type { ExpenseData } from "../../util/expense";

type FilteredExpensesListProps = {
  expenses: ExpenseData[];
};

/** Expenses of one category, period or traveller, grouped like the Expense list. */
export default function FilteredExpensesList({
  expenses,
}: FilteredExpensesListProps) {
  const layout = useLayoutProfile();
  const navigation = useNavigation();
  const { tripCurrency } = useContext(TripContext);
  const listed = useMemo(
    () => expenses.filter((expense) => !isShadowExpense(expense)),
    [expenses]
  );
  const entries = useExpenseListEntries(
    listed,
    groupingPeriodFor(listed, new Date())
  );

  const navigateToExpense = useCallback(
    (expenseId: string) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      navigation.navigate("ManageExpense" as never, { expenseId } as never);
    },
    [navigation]
  );

  const rows = entries.map((entry) =>
    entry.kind === "header" ? (
      <ExpenseListSectionHeader
        key={entry.key}
        label={entry.label}
        total={entry.total}
        currency={tripCurrency}
      />
    ) : (
      <ExpenseListRow
        key={entry.key}
        {...entry.expense}
        layoutVariant="ledger"
        underDayHeader={entry.underDayHeader}
        onPress={() => navigateToExpense(entry.expense.id)}
      />
    )
  );

  if (!layout.isLargeScreen) {
    return (
      <ScrollView
        testID="filtered-expenses-list"
        contentContainerStyle={styles.listContent}
      >
        {rows}
      </ScrollView>
    );
  }

  // As tall as its rows; a long list scrolls inside the card.
  return (
    <View testID="filtered-expenses-card" style={styles.card}>
      <ScrollView
        testID="filtered-expenses-list"
        contentContainerStyle={{ paddingBottom: layout.space(1) }}
      >
        {rows}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingBottom: 16,
    backgroundColor: GlobalStyles.colors.backgroundColor,
  },
  card: {
    flexShrink: 1,
    overflow: "hidden",
    borderRadius: 16,
    backgroundColor: GlobalStyles.colors.backgroundColor,
  },
});
