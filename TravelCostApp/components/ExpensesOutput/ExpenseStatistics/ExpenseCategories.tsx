import React, { useContext, useMemo } from "react";
import PropTypes from "prop-types";

import BreakdownList, { type BreakdownItem } from "./BreakdownList";
import IconChip from "../../UI/IconChip";
import { TripContext } from "../../../store/trip-context";
import { UserContext } from "../../../store/user-context";
import {
  findCategory,
  getCatLocalized,
  getCatSymbolMMKV,
} from "../../../util/category";
import { categoryColor } from "../../../util/category-color";
import { groupExpenses } from "../../../util/expense-breakdown";
import { toExpenseNavigationDtos } from "../../../util/expense-navigation-dto";
import {
  processTitleStringFilteredPiecharts,
  TITLE_SEPARATOR,
} from "../../../util/string";

/** Spending by category: a bar of all shares, then one row per category. */
const ExpenseCategories = ({
  expenses,
  periodName,
  navigation,
  refreshControl = undefined,
  header = undefined,
}) => {
  const { tripCurrency } = useContext(TripContext);
  const { catIconNames } = useContext(UserContext);

  const items: BreakdownItem[] = useMemo(
    () =>
      groupExpenses(expenses, (expense) => [expense.category]).map((group) => {
        const color = categoryColor(group.key);
        const icon =
          findCategory(group.key, catIconNames)?.icon ??
          getCatSymbolMMKV(group.key);
        const label = getCatLocalized(group.key);
        return {
          key: group.key ?? "undefined",
          label,
          amount: group.sum,
          color,
          leading: <IconChip icon={icon} color={color} />,
          onPress: () =>
            navigation.navigate("FilteredExpenses", {
              expenses: toExpenseNavigationDtos(group.expenses),
              dayString:
                label +
                TITLE_SEPARATOR +
                processTitleStringFilteredPiecharts(periodName, tripCurrency, {
                  item: { sumCat: group.sum },
                }),
            }),
        };
      }),
    [catIconNames, expenses, navigation, periodName, tripCurrency],
  );

  return (
    <BreakdownList
      testID="expense-categories"
      items={items}
      showShareBar
      header={header}
      refreshControl={refreshControl}
    />
  );
};

export default ExpenseCategories;

ExpenseCategories.propTypes = {
  expenses: PropTypes.array,
  periodName: PropTypes.string,
  navigation: PropTypes.object,
  refreshControl: PropTypes.element,
  header: PropTypes.node,
};
