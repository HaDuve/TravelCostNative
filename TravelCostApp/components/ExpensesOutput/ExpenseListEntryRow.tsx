import React, { useContext } from "react";
import PropTypes from "prop-types";

import ExpenseListRow from "./ExpenseListRow";
import ExpenseListSectionHeader from "./ExpenseListSectionHeader";
import { TripContext } from "../../store/trip-context";
import type { ExpenseListEntry } from "../../util/expense-list-sections";

type ExpenseListEntryRowProps = {
  entry: ExpenseListEntry;
  onPressExpense: (expenseId: string) => void;
};

/** One row of a read-only Expense list: a date divider or an Expense. */
export default function ExpenseListEntryRow({
  entry,
  onPressExpense,
}: ExpenseListEntryRowProps) {
  const { tripCurrency } = useContext(TripContext);

  if (entry.kind === "header") {
    return (
      <ExpenseListSectionHeader
        label={entry.label}
        total={entry.total}
        currency={tripCurrency}
      />
    );
  }
  return (
    <ExpenseListRow
      {...entry.expense}
      underDayHeader={entry.underDayHeader}
      onPress={() => onPressExpense(entry.expense.id)}
    />
  );
}

ExpenseListEntryRow.propTypes = {
  entry: PropTypes.object.isRequired,
  onPressExpense: PropTypes.func.isRequired,
};
