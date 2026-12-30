import { StyleSheet, Text, View } from "react-native";
import React from "react";

import { i18n } from "../i18n/i18n";

import ExpensesOutput from "../components/ExpensesOutput/ExpensesOutput";
import { GlobalStyles } from "../constants/styles";
import PropTypes from "prop-types";
import BackButton from "../components/UI/BackButton";
import ModalScreenHeader from "../components/UI/ModalScreenHeader";
import BlurPremium from "../components/Premium/BlurPremium";
import ActionRowStack from "../components/UI/ActionRowStack";
import ModalFrame from "../components/layout/ModalFrame";
import { buildAddExpenseHereAction } from "../components/UI/AddExpensesHereButton";
import { useNavigation } from "@react-navigation/native";
import { getEarliestDate } from "../util/date";
import { ExpenseData } from "../util/expense";
import { useLayoutProfile } from "../store/layout-context";
import {
  expenseDateToIsoString,
  hydrateExpensesFromNavigationDtos,
} from "../util/expense-navigation-dto";

const FilteredExpenses = ({ route, expensesAsArg, dayStringAsArg }) => {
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
  const withArgs = expensesAsArg ? true : false;
  const navigation = useNavigation();
  const layout = useLayoutProfile();
  const { isLargeScreen } = layout;
  const earliestDate = getEarliestDate(
    expenses.map((exp: ExpenseData) => expenseDateToIsoString(exp.date))
  );
  const addExpenseAction = buildAddExpenseHereAction(earliestDate, (screen, params) =>
    navigation.navigate(screen as never, params as never)
  );
  // ||new Date(dayString).toISOString();

  // if (!expenses || expenses?.length < 1) {
  //   Toast.show({
  //     type: "error",
  //     text1: `${i18n.t("noExpensesText")} ${dayString}`,
  //     visibilityTime: 1000,
  //   });
  //   navigation?.pop();
  //   return <>{}</>;
  // }
  return (
    <View style={styles.container}>
      <ModalFrame
        layout={layout}
        testID="filtered-expenses-modal-frame"
        style={styles.modalFrame}
      >
        {!withArgs && isLargeScreen && (
          <ModalScreenHeader
            testID="filtered-expenses-header"
            title={dayString}
            titleLines={2}
            leading="back"
            onLeadingPress={() => navigation.goBack()}
          />
        )}
        {!withArgs && !isLargeScreen && (
          <>
            <View style={styles.titleContainer}>
              <BackButton
                style={{ marginTop: -20, marginBottom: 0, padding: 4 }}
              ></BackButton>
              <Text style={styles.titleText}>{dayString}</Text>
            </View>

            <View testID="filtered-expenses-divider" style={styles.shadow}></View>
          </>
        )}
        <ExpensesOutput
          expenses={expenses}
          showSumForTravellerName={showSumForTravellerName}
          isFiltered
        />
        {/* <BlurPremium canBack /> */}
        {!withArgs && (
          <View
            style={[
              styles.footerActions,
              isLargeScreen && { paddingTop: layout.space(3) },
            ]}
          >
            {addExpenseAction ? (
              <ActionRowStack
                showChevron={false}
                actions={[
                  addExpenseAction,
                  {
                    testID: "filtered-expenses-back",
                    tier: "secondary",
                    label: i18n.t("back"),
                    icon: "arrow-back-outline",
                    onPress: () => navigation.pop(),
                  },
                ]}
              />
            ) : (
              <ActionRowStack
                showChevron={false}
                actions={[
                  {
                    testID: "filtered-expenses-back",
                    tier: "secondary",
                    label: i18n.t("back"),
                    icon: "arrow-back-outline",
                    onPress: () => navigation.pop(),
                  },
                ]}
              />
            )}
          </View>
        )}
      </ModalFrame>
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
    padding: "1%",
    justifyContent: "center",
  },
  modalFrame: {
    flex: 1,
  },
  titleText: {
    fontSize: 20,
    fontWeight: "bold",
    color: GlobalStyles.colors.textColor,
    // center text
    textAlign: "center",
    width: "80%",
  },
  titleContainer: {
    marginVertical: "4%",
    flexDirection: "row",
  },
  footerActions: {
    paddingHorizontal: "2%",
    paddingBottom: "2%",
  },
  shadow: {
    borderTopWidth: 1,
    borderBottomWidth: 0,
    borderTopColor: GlobalStyles.colors.gray600,
    borderBottomColor: GlobalStyles.colors.gray600,
    minHeight: 1,
    backgroundColor: GlobalStyles.colors.backgroundColor,
    elevation: 2,
    shadowColor: GlobalStyles.colors.textColor,
    shadowOffset: { width: 1, height: 2.5 },
    shadowOpacity: 0.9,
    shadowRadius: 4,
    zIndex: 2,
  },
});
