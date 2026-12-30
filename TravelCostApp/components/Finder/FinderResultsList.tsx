import React, { useCallback } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import PropTypes from "prop-types";

import ExpenseListEntryRow from "../ExpensesOutput/ExpenseListEntryRow";
import { GlobalStyles } from "../../constants/styles";
import { useDatedExpenseListEntries } from "../../hooks/useExpenseListEntries";
import { i18n } from "../../i18n/i18n";
import type { ExpenseData } from "../../util/expense";
import type { ExpenseListEntry } from "../../util/expense-list-sections";

type FinderResultsListProps = {
  expenses: ExpenseData[];
};

/** Live results next to the filters, on desktop windows only. */
export default function FinderResultsList({
  expenses,
}: FinderResultsListProps) {
  const navigation = useNavigation();

  const entries = useDatedExpenseListEntries(expenses);

  const openExpense = useCallback(
    (expenseId: string) =>
      (navigation as any).navigate("ManageExpense", { expenseId }),
    [navigation]
  );
  const renderItem = useCallback(
    ({ item }: { item: ExpenseListEntry }) => (
      <ExpenseListEntryRow entry={item} onPressExpense={openExpense} />
    ),
    [openExpense]
  );

  return (
    <FlatList
      testID="finder-results-list"
      style={styles.list}
      data={entries}
      renderItem={renderItem}
      keyExtractor={(entry) => entry.key}
      keyboardShouldPersistTaps="handled"
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={styles.emptyText}>{i18n.t("noResults")}</Text>
        </View>
      }
    />
  );
}

FinderResultsList.propTypes = {
  expenses: PropTypes.array.isRequired,
};

const styles = StyleSheet.create({
  list: {
    flex: 1,
    maxWidth: 960,
  },
  empty: {
    paddingTop: 80,
    alignItems: "center",
  },
  emptyText: {
    fontSize: 17,
    color: GlobalStyles.colors.gray700,
  },
});
