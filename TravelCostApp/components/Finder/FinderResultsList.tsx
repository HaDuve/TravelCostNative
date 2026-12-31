import React, { useCallback, useMemo } from "react";
import { FlatList, StyleSheet } from "react-native";
import { useNavigation } from "@react-navigation/native";
import PropTypes from "prop-types";

import ExpenseListEntryRow from "../ExpensesOutput/ExpenseListEntryRow";
import EmptyState from "../UI/EmptyState";
import { useDatedExpenseListEntries } from "../../hooks/useExpenseListEntries";
import { i18n } from "../../i18n/i18n";
import type { ExpenseData } from "../../util/expense";
import {
  expenseRowPositions,
  type ExpenseListEntry,
} from "../../util/expense-list-sections";

type FinderResultsListProps = {
  expenses: ExpenseData[];
};

/** What the filters of the Finder find, while they are being set. */
export default function FinderResultsList({
  expenses,
}: FinderResultsListProps) {
  const navigation = useNavigation();

  const entries = useDatedExpenseListEntries(expenses);

  const openExpense = useCallback(
    (expenseId: string) =>
      (navigation as any).navigate("ManageExpense", { expenseId }),
    [navigation],
  );
  const positions = useMemo(() => expenseRowPositions(entries), [entries]);
  const renderItem = useCallback(
    ({ item, index }: { item: ExpenseListEntry; index: number }) => (
      <ExpenseListEntryRow
        entry={item}
        position={positions[index]}
        onPressExpense={openExpense}
      />
    ),
    [openExpense, positions],
  );

  return (
    <FlatList
      testID="finder-results-list"
      style={styles.list}
      data={entries}
      renderItem={renderItem}
      keyExtractor={(entry) => entry.key}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.content}
      ListEmptyComponent={
        <EmptyState
          testID="finder-no-results"
          icon="search-outline"
          title={i18n.t("noResults")}
        />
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
  content: {
    paddingBottom: 32,
  },
});
