import React, { useContext } from "react";
import PropTypes from "prop-types";

import ExpenseListRow from "./ExpenseListRow";
import ExpenseListSectionHeader from "./ExpenseListSectionHeader";
import RowCard from "../UI/RowCard";
import { TripContext } from "../../store/trip-context";
import type {
  ExpenseListEntry,
  ExpenseRowPosition,
} from "../../util/expense-list-sections";

type ExpenseListEntryRowProps = {
  entry: ExpenseListEntry;
  /** Where an Expense stands in its group, from `expenseRowPositions`. */
  position?: ExpenseRowPosition;
  onPressExpense: (expenseId: string) => void;
};

/** One row of a read-only Expense list: a date divider or an Expense. */
export default function ExpenseListEntryRow({
  entry,
  position,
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
    <RowCard position={position}>
      <ExpenseListRow
        {...entry.expense}
        underDayHeader={entry.underDayHeader}
        onPress={() => onPressExpense(entry.expense.id)}
      />
    </RowCard>
  );
}

ExpenseListEntryRow.propTypes = {
  entry: PropTypes.object.isRequired,
  position: PropTypes.string,
  onPressExpense: PropTypes.func.isRequired,
};
