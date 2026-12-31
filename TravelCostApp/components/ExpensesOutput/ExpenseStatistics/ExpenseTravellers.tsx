import React, { useContext, useMemo } from "react";
import PropTypes from "prop-types";

import BreakdownList, { type BreakdownItem } from "./BreakdownList";
import Avatar from "../../UI/Avatar";
import { Colors } from "../../../constants/theme";
import { TripContext } from "../../../store/trip-context";
import { groupExpenses } from "../../../util/expense-breakdown";
import { toExpenseNavigationDtos } from "../../../util/expense-navigation-dto";
import { sumByTraveller } from "../../../util/expenseTotals";
import {
  processTitleStringFilteredPiecharts,
  TITLE_SEPARATOR,
} from "../../../util/string";

/** Spending by Nomad: each one's share of every Expense they are part of. */
const ExpenseTravellers = ({
  expenses,
  periodName,
  navigation,
  refreshControl = undefined,
  header = undefined,
}) => {
  const { tripCurrency } = useContext(TripContext);

  const items: BreakdownItem[] = useMemo(
    () =>
      groupExpenses(
        expenses,
        (expense) =>
          expense.splitList && expense.splitList.length !== 0
            ? expense.splitList.map((split) => split.userName)
            : [expense.whoPaid],
        (group, traveller) => Number(sumByTraveller(group, traveller)),
      ).map((group) => ({
        key: String(group.key),
        label: String(group.key ?? ""),
        amount: group.sum,
        color: Colors.brand2,
        leading: <Avatar name={group.key} size={40} />,
        onPress: () =>
          navigation.navigate("FilteredExpenses", {
            expenses: toExpenseNavigationDtos(group.expenses),
            dayString:
              group.key +
              TITLE_SEPARATOR +
              processTitleStringFilteredPiecharts(periodName, tripCurrency, {
                item: { sumCat: group.sum },
              }),
            showSumForTravellerName: group.key,
          }),
      })),
    [expenses, navigation, periodName, tripCurrency],
  );

  return (
    <BreakdownList
      testID="expense-travellers"
      items={items}
      header={header}
      refreshControl={refreshControl}
    />
  );
};

export default ExpenseTravellers;

ExpenseTravellers.propTypes = {
  expenses: PropTypes.array,
  periodName: PropTypes.string,
  navigation: PropTypes.object,
  refreshControl: PropTypes.element,
  header: PropTypes.node,
};
