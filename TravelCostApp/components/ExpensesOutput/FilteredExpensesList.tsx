import React, { useCallback } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import * as Haptics from "expo-haptics";

import ExpenseListRow from "./ExpenseListRow";
import { useLayoutProfile } from "../../store/layout-context";
import { GlobalStyles } from "../../constants/styles";
import type { ExpenseData } from "../../util/expense";

type FilteredExpensesListProps = {
  expenses: ExpenseData[];
};

export default function FilteredExpensesList({
  expenses,
}: FilteredExpensesListProps) {
  const layout = useLayoutProfile();
  const navigation = useNavigation();

  const navigateToExpense = useCallback(
    (expenseId: string) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      navigation.navigate("ManageExpense" as never, { expenseId } as never);
    },
    [navigation]
  );

  const rows = expenses.map((expense) => (
    <ExpenseListRow
      key={expense.id}
      {...expense}
      layoutVariant="ledger"
      onPress={() => navigateToExpense(expense.id)}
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
        contentContainerStyle={{ paddingVertical: layout.space(1) }}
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
