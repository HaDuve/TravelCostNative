import React, { useContext, useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import PropTypes from "prop-types";

import BreakdownList, { type BreakdownItem } from "./BreakdownList";
import { Colors, scaled } from "../../../constants/theme";
import { TripContext } from "../../../store/trip-context";
import { getCurrencySymbol } from "../../../util/currencySymbol";
import { groupExpenses } from "../../../util/expense-breakdown";
import { toExpenseNavigationDtos } from "../../../util/expense-navigation-dto";
import {
  processTitleStringFilteredPiecharts,
  TITLE_SEPARATOR,
} from "../../../util/string";

/** Spending by the currency an Expense was paid in, in the Trip currency. */
const ExpenseCurrencies = ({
  expenses,
  periodName,
  navigation,
  refreshControl = undefined,
  header = undefined,
}) => {
  const { tripCurrency } = useContext(TripContext);

  const items: BreakdownItem[] = useMemo(
    () =>
      groupExpenses(expenses, (expense) => [expense.currency]).map((group) => ({
        key: String(group.key),
        label: String(group.key ?? ""),
        amount: group.sum,
        color: Colors.brand2,
        leading: (
          <View style={styles.symbolChip}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              allowFontScaling={false}
              style={styles.symbol}
            >
              {getCurrencySymbol(group.key)}
            </Text>
          </View>
        ),
        onPress: () =>
          navigation.navigate("FilteredExpenses", {
            expenses: toExpenseNavigationDtos(group.expenses),
            dayString:
              group.key +
              TITLE_SEPARATOR +
              processTitleStringFilteredPiecharts(periodName, tripCurrency, {
                item: { sumCat: group.sum },
              }),
          }),
      })),
    [expenses, navigation, periodName, tripCurrency],
  );

  return (
    <BreakdownList
      testID="expense-currencies"
      items={items}
      header={header}
      refreshControl={refreshControl}
    />
  );
};

export default ExpenseCurrencies;

ExpenseCurrencies.propTypes = {
  expenses: PropTypes.array,
  periodName: PropTypes.string,
  navigation: PropTypes.object,
  refreshControl: PropTypes.element,
  header: PropTypes.node,
};

const CHIP = scaled(40);

const styles = StyleSheet.create({
  symbolChip: {
    width: CHIP,
    height: CHIP,
    borderRadius: Math.round(CHIP * 0.3),
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    backgroundColor: Colors.tint,
  },
  symbol: {
    fontSize: scaled(17),
    fontWeight: "700",
    color: Colors.brand,
  },
});
