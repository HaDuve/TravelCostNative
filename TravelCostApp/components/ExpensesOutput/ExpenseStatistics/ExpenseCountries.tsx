import React, { useContext, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import PropTypes from "prop-types";

import BreakdownList, { type BreakdownItem } from "./BreakdownList";
import ExpenseCountryFlag from "../ExpenseCountryFlag";
import IconChip from "../../UI/IconChip";
import { Colors, scaled } from "../../../constants/theme";
import { TripContext } from "../../../store/trip-context";
import { groupExpenses } from "../../../util/expense-breakdown";
import { toExpenseNavigationDtos } from "../../../util/expense-navigation-dto";
import {
  processTitleStringFilteredPiecharts,
  TITLE_SEPARATOR,
} from "../../../util/string";

/** Expenses without a country. */
const NO_COUNTRY = "Worldwide / Unknown";

/** Spending by the country an Expense was made in. */
const ExpenseCountries = ({
  expenses,
  periodName,
  navigation,
  refreshControl = undefined,
  header = undefined,
}) => {
  const { tripCurrency } = useContext(TripContext);

  const items: BreakdownItem[] = useMemo(
    () =>
      groupExpenses(expenses, (expense) => [
        expense.country?.trim() || NO_COUNTRY,
      ]).map((group) => ({
        key: group.key,
        label: group.key,
        amount: group.sum,
        color: Colors.brand2,
        leading:
          group.key === NO_COUNTRY ? (
            <IconChip icon="globe-outline" color={Colors.ink3} />
          ) : (
            <View style={styles.flagChip}>
              <ExpenseCountryFlag countryName={group.key} size={18} />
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
      testID="expense-countries"
      items={items}
      header={header}
      refreshControl={refreshControl}
    />
  );
};

export default ExpenseCountries;

ExpenseCountries.propTypes = {
  expenses: PropTypes.array,
  periodName: PropTypes.string,
  navigation: PropTypes.object,
  refreshControl: PropTypes.element,
  header: PropTypes.node,
};

const CHIP = scaled(40);

const styles = StyleSheet.create({
  flagChip: {
    width: CHIP,
    height: CHIP,
    borderRadius: Math.round(CHIP * 0.3),
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.sunken,
  },
});
