import { StyleSheet, View } from "react-native";
import React from "react";
import PropTypes from "prop-types";
import { useNavigation } from "@react-navigation/native";

import ExpensesOutput from "../components/ExpensesOutput/ExpensesOutput";
import { Colors } from "../constants/theme";
import ModalScreenHeader from "../components/UI/ModalScreenHeader";
import ModalFooter from "../components/UI/ModalFooter";
import ActionRowStack from "../components/UI/ActionRowStack";
import ModalFrame from "../components/layout/ModalFrame";
import {
  buildAddExpenseHereAction,
  dayOfExpenses,
} from "../components/UI/AddExpensesHereButton";
import { ExpenseData } from "../util/expense";
import { useLayoutProfile } from "../store/layout-context";
import {
  expenseDateToIsoString,
  hydrateExpensesFromNavigationDtos,
} from "../util/expense-navigation-dto";
import { sheetLeading } from "../util/sheet-leading";
import { splitScreenTitle } from "../util/string";

/**
 * The Expenses behind a row or a chart: of one day, period, category,
 * Nomad, country or currency. Also the last view of FilteredPieCharts,
 * which hands the Expenses over and keeps header and footer to itself.
 */
const FilteredExpenses = ({
  route = undefined,
  expensesAsArg = undefined,
  dayStringAsArg = undefined,
}) => {
  const routeParams = route?.params;
  const { expenses, dayString, showSumForTravellerName } = expensesAsArg
    ? {
        expenses: expensesAsArg,
        dayString: dayStringAsArg,
        showSumForTravellerName: "",
      }
    : {
        ...routeParams,
        expenses: hydrateExpensesFromNavigationDtos(routeParams?.expenses ?? []),
      };
  const isEmbedded = expensesAsArg ? true : false;
  const navigation = useNavigation();
  const layout = useLayoutProfile();
  const day = dayOfExpenses(
    expenses.map((exp: ExpenseData) => expenseDateToIsoString(exp.date))
  );
  const addExpenseAction = buildAddExpenseHereAction(day, (screen, params) =>
    navigation.navigate(screen as never, params as never)
  );
  const { title, subtitle } = splitScreenTitle(dayString);

  const list = (
    <ExpensesOutput
      expenses={expenses}
      showSumForTravellerName={showSumForTravellerName}
      isFiltered
    />
  );
  if (isEmbedded) {
    return <View style={styles.embedded}>{list}</View>;
  }

  return (
    <View style={styles.container}>
      {/* The header and the footer span the sheet, as on every other sheet:
          the way out sits in the corner of the sheet, also where the sheet
          is wider than what it shows. */}
      <ModalScreenHeader
        testID="filtered-expenses-header"
        title={title}
        titleLines={2}
        subtitle={subtitle}
        leading={sheetLeading(navigation, route?.key, "back")}
        leadingTestID="filtered-expenses-back"
        onLeadingPress={() => navigation.goBack()}
      />
      <ModalFrame
        layout={layout}
        testID="filtered-expenses-modal-frame"
        style={styles.modalFrame}
      >
        <View style={styles.embedded}>{list}</View>
      </ModalFrame>
      {addExpenseAction && (
        <ModalFooter>
          <ModalFrame layout={layout} testID="filtered-expenses-footer-frame">
            <ActionRowStack showChevron={false} actions={[addExpenseAction]} />
          </ModalFrame>
        </ModalFooter>
      )}
    </View>
  );
};

export default FilteredExpenses;

FilteredExpenses.propTypes = {
  route: PropTypes.object,
  navigation: PropTypes.object,
  showSumForTravellerName: PropTypes.string,
  expensesAsArg: PropTypes.array,
  dayStringAsArg: PropTypes.string,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.canvas,
  },
  modalFrame: {
    flex: 1,
  },
  embedded: {
    flex: 1,
  },
});
