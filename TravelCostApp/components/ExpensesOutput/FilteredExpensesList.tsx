import React, { useCallback, useMemo } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import * as Haptics from "expo-haptics";

import ExpenseListEntryRow from "./ExpenseListEntryRow";
import { useDatedExpenseListEntries } from "../../hooks/useExpenseListEntries";
import { useLayoutProfile } from "../../store/layout-context";
import { Colors, Radius } from "../../constants/theme";
import type { ExpenseData } from "../../util/expense";
import { expenseRowPositions } from "../../util/expense-list-sections";

type FilteredExpensesListProps = {
  expenses: ExpenseData[];
};

/** Expenses of one category, period or traveller, grouped like the Expense list. */
export default function FilteredExpensesList({
  expenses,
}: FilteredExpensesListProps) {
  const layout = useLayoutProfile();
  const navigation = useNavigation();
  const entries = useDatedExpenseListEntries(expenses);

  const navigateToExpense = useCallback(
    (expenseId: string) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      navigation.navigate("ManageExpense" as never, { expenseId } as never);
    },
    [navigation]
  );

  const positions = useMemo(() => expenseRowPositions(entries), [entries]);
  const rows = entries.map((entry, index) => (
    <ExpenseListEntryRow
      key={entry.key}
      entry={entry}
      position={positions[index]}
      onPressExpense={navigateToExpense}
    />
  ));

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
    paddingBottom: 24,
    backgroundColor: Colors.canvas,
  },
  card: {
    flexShrink: 1,
    overflow: "hidden",
    borderRadius: Radius.lg,
    backgroundColor: Colors.canvas,
  },
});
