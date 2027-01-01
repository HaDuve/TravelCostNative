import { StyleSheet, View } from "react-native";
import React, { useMemo, useState } from "react";
import PropTypes from "prop-types";

import { i18n } from "../i18n/i18n";

import { Colors } from "../constants/theme";
import ExpenseCategories from "../components/ExpensesOutput/ExpenseStatistics/ExpenseCategories";
import ExpenseTravellers from "../components/ExpensesOutput/ExpenseStatistics/ExpenseTravellers";
import ExpenseCountries from "../components/ExpensesOutput/ExpenseStatistics/ExpenseCountries";
import ExpenseCurrencies from "../components/ExpensesOutput/ExpenseStatistics/ExpenseCurrencies";
import ActionRowStack from "../components/UI/ActionRowStack";
import ModalFrame from "../components/layout/ModalFrame";
import {
  buildAddExpenseHereAction,
  dayOfExpenses,
} from "../components/UI/AddExpensesHereButton";
import FilteredExpenses from "./FilteredExpenses";
import ModalScreenHeader from "../components/UI/ModalScreenHeader";
import ModalFooter from "../components/UI/ModalFooter";
import PillTabs from "../components/UI/PillTabs";
import { ExpenseData } from "../util/expense";
import { useLayoutProfile } from "../store/layout-context";
import {
  expenseDateToIsoString,
  hydrateExpensesFromNavigationDtos,
} from "../util/expense-navigation-dto";
import { sheetLeading } from "../util/sheet-leading";
import { splitScreenTitle } from "../util/string";

const VIEWS = ["categories", "travellers", "countries", "currencies", "expenses"];

/**
 * One period, a category or another part of the Expenses, opened from a chart
 * or a row: where that money went, and the Expenses themselves.
 */
const FilteredPieCharts = ({ navigation, route }) => {
  const { dayString, noList = false } = route.params;
  const expenses = useMemo(
    () => hydrateExpensesFromNavigationDtos(route.params?.expenses ?? []),
    [route.params?.expenses]
  );
  const [view, setView] = useState(0);
  const layout = useLayoutProfile();

  const tabs = useMemo(
    () =>
      VIEWS.filter((name) => !(noList && name === "expenses")).map(
        (name, index) => ({
          value: index,
          label: i18n.t(name),
          testID: `filtered-pie-charts-tab-${name}`,
        })
      ),
    [noList]
  );

  const contents = useMemo(
    () => [
      <ExpenseCategories
        key={0}
        expenses={expenses}
        periodName={dayString}
        navigation={navigation}
      />,
      <ExpenseTravellers
        key={1}
        expenses={expenses}
        periodName={dayString}
        navigation={navigation}
      />,
      <ExpenseCountries
        key={2}
        expenses={expenses}
        periodName={dayString}
        navigation={navigation}
      />,
      <ExpenseCurrencies
        key={3}
        expenses={expenses}
        periodName={dayString}
        navigation={navigation}
      />,
      !noList && (
        <FilteredExpenses
          key={4}
          expensesAsArg={expenses}
          dayStringAsArg={dayString}
        />
      ),
    ],
    [dayString, expenses, navigation, noList]
  );

  const day = useMemo(
    () =>
      dayOfExpenses(
        expenses.map((exp: ExpenseData) => expenseDateToIsoString(exp.date))
      ),
    [expenses]
  );
  const addExpenseAction = buildAddExpenseHereAction(day, (screen, params) =>
    navigation.navigate(screen, params)
  );
  const { title, subtitle } = splitScreenTitle(dayString);

  return (
    <View style={styles.container}>
      {/* The header and the footer span the sheet, as on every other sheet:
          the way out sits in the corner of the sheet, also where the sheet
          is wider than what it shows. */}
      <ModalScreenHeader
        testID="filtered-pie-charts-header"
        title={title}
        titleLines={2}
        subtitle={subtitle}
        leading={sheetLeading(navigation, route?.key, "close")}
        leadingTestID="filtered-pie-charts-close"
        onLeadingPress={() => navigation.goBack()}
        // The tabs follow at once and stay in place: nothing scrolls away
        // under the header, and a fade would lie over the tabs.
        fadeColor={null}
      />
      <ModalFrame
        layout={layout}
        testID="filtered-pie-charts-modal-frame"
        style={styles.modalFrame}
      >
        <View style={{ paddingBottom: layout.space(2) }}>
          <PillTabs<number>
            testID="filtered-pie-charts-tabs"
            options={tabs}
            value={view}
            onChange={setView}
            inset={layout.space(3)}
          />
        </View>
        <View style={styles.content}>{contents[view]}</View>
      </ModalFrame>
      {addExpenseAction && (
        <ModalFooter>
          <ModalFrame layout={layout} testID="filtered-pie-charts-footer-frame">
            <ActionRowStack showChevron={false} actions={[addExpenseAction]} />
          </ModalFrame>
        </ModalFooter>
      )}
    </View>
  );
};

export default FilteredPieCharts;
FilteredPieCharts.propTypes = {
  navigation: PropTypes.object.isRequired,
  route: PropTypes.object.isRequired,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.canvas,
  },
  modalFrame: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
});
