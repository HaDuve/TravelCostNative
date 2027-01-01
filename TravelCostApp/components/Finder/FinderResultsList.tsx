import React, { useCallback, useMemo } from "react";
import { FlatList, StyleSheet } from "react-native";
import { useNavigation } from "@react-navigation/native";
import PropTypes from "prop-types";

import ExpenseListEntryRow from "../ExpensesOutput/ExpenseListEntryRow";
import ActionRow from "../UI/ActionRow";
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
  /** A search word or a date narrows the list down. */
  isFiltering?: boolean;
  /** Takes search word and date away again. */
  onClearFilters?: () => void;
  /** Free room that leads the results, below a pinned header. */
  topSpace?: number;
};

/** What the filters of the Finder find, while they are being set. */
export default function FinderResultsList({
  expenses,
  isFiltering = false,
  onClearFilters,
  topSpace = 0,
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
      contentContainerStyle={[styles.content, { paddingTop: topSpace }]}
      ListEmptyComponent={
        isFiltering ? (
          <EmptyState
            testID="finder-no-results"
            icon="search-outline"
            title={i18n.t("noResults")}
            text={i18n.t("finderNoResultsHint")}
          >
            {onClearFilters && (
              <ActionRow
                testID="finder-clear-filters"
                tier="secondary"
                label={i18n.t("finderClearFilters")}
                icon="close-circle-outline"
                showChevron={false}
                onPress={onClearFilters}
              />
            )}
          </EmptyState>
        ) : (
          // Nothing is filtered out: the Trip has no Expenses to look through.
          <EmptyState
            testID="finder-nothing-yet"
            icon="receipt-outline"
            title={i18n.t("finderNothingYetTitle")}
            text={i18n.t("finderNothingYetText")}
          />
        )
      }
    />
  );
}

FinderResultsList.propTypes = {
  expenses: PropTypes.array.isRequired,
  isFiltering: PropTypes.bool,
  onClearFilters: PropTypes.func,
  topSpace: PropTypes.number,
};

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
  content: {
    paddingBottom: 32,
  },
});
