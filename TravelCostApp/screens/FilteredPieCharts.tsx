import { Platform, StyleSheet, Text, View } from "react-native";
import React, { useCallback, useContext, useMemo, useState } from "react";
import PropTypes from "prop-types";

import { i18n } from "../i18n/i18n";

import IconButton from "../components/UI/IconButton";
import * as Haptics from "expo-haptics";
import { GlobalStyles } from "../constants/styles";
import ExpenseCategories from "../components/ExpensesOutput/ExpenseStatistics/ExpenseCategories";
import ExpenseTravellers from "../components/ExpensesOutput/ExpenseStatistics/ExpenseTravellers";
import ExpenseCountries from "../components/ExpensesOutput/ExpenseStatistics/ExpenseCountries";
import ExpenseCurrencies from "../components/ExpensesOutput/ExpenseStatistics/ExpenseCurrencies";
import ActionRowStack from "../components/UI/ActionRowStack";
import ModalFrame from "../components/layout/ModalFrame";
import { buildAddExpenseHereAction } from "../components/UI/AddExpensesHereButton";
import FilteredExpenses from "./FilteredExpenses";
import BackButton from "../components/UI/BackButton";
import ModalScreenHeader from "../components/UI/ModalScreenHeader";
import { ExpenseData } from "../util/expense";
import { getEarliestDate } from "../util/date";
import { dynamicScale } from "../util/scalingUtil";
import { OrientationContext } from "../store/orientation-context";
import { useLayoutProfile } from "../store/layout-context";
import {
  expenseDateToIsoString,
  hydrateExpensesFromNavigationDtos,
} from "../util/expense-navigation-dto";

const FilteredPieCharts = ({ navigation, route }) => {
  const { dayString, noList = false } = route.params;
  const expenses = useMemo(
    () => hydrateExpensesFromNavigationDtos(route.params?.expenses ?? []),
    [route.params?.expenses]
  );
  const [toggleGraphEnum, setToggleGraphEnum] = useState(0);

  const { isPortrait } = useContext(OrientationContext);
  const layout = useLayoutProfile();
  const { isLargeScreen } = layout;
  const isLandscapePhone = !isPortrait && !isLargeScreen;
  // contents and titleStrings have to match in legth and correspond!
  const titleStrings = [
    i18n.t("categories"),
    i18n.t("travellers"),
    i18n.t("countries"),
    i18n.t("currencies"),
    !noList && i18n.t("expenses"),
  ];
  const contents = useMemo(
    () => [
      <ExpenseCategories
        key={0}
        expenses={expenses}
        periodName={dayString}
        navigation={navigation}
        forcePortraitFormat
      />,
      <ExpenseTravellers
        key={1}
        expenses={expenses}
        periodName={dayString}
        navigation={navigation}
        forcePortraitFormat
      ></ExpenseTravellers>,
      <ExpenseCountries
        key={2}
        expenses={expenses}
        periodName={dayString}
        navigation={navigation}
        forcePortraitFormat
      ></ExpenseCountries>,
      <ExpenseCurrencies
        key={3}
        expenses={expenses}
        periodName={dayString}
        navigation={navigation}
        forcePortraitFormat
      ></ExpenseCurrencies>,
      !noList && (
        <FilteredExpenses
          key={4}
          expensesAsArg={expenses}
          dayStringAsArg={dayString}
        ></FilteredExpenses>
      ),
    ],
    [dayString, expenses, navigation, noList]
  );
  if (contents?.length !== titleStrings?.length)
    console.error("Lengths do not match");
  const contentsMaxIndex = useMemo(() => {
    if (noList) return titleStrings.length - 2;
    return titleStrings.length - 1;
  }, [noList, titleStrings.length]);

  const nextHandler = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setToggleGraphEnum((current) =>
      current == contentsMaxIndex ? 0 : current + 1
    );
  }, [contentsMaxIndex]);

  const previousHandler = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setToggleGraphEnum((current) =>
      current == 0 ? contentsMaxIndex : current - 1
    );
  }, [contentsMaxIndex]);

  const earliestDate = useMemo(
    () =>
      getEarliestDate(
        expenses.map((exp: ExpenseData) => expenseDateToIsoString(exp.date))
      ),
    [expenses]
  );
  const addExpenseAction = buildAddExpenseHereAction(earliestDate, (screen, params) =>
    navigation.navigate(screen, params)
  );
  const backAction = {
    testID: "filtered-pie-charts-back",
    tier: "secondary" as const,
    label: i18n.t("back"),
    icon: "arrow-back-outline" as const,
    onPress: () => navigation.pop(),
  };

  return (
    <View style={styles.container}>
      <ModalFrame
        layout={layout}
        testID="filtered-pie-charts-modal-frame"
        style={styles.modalFrame}
      >
        <View
          style={[
            isLandscapePhone && styles.landscapeTitleContainer,
          ]}
        >
        {isLargeScreen ? (
          <ModalScreenHeader
            testID="filtered-pie-charts-header"
            title={dayString}
            titleLines={2}
            leading="close"
            onLeadingPress={() => navigation.goBack()}
          />
        ) : (
          <View style={styles.firstTitleContainer}>
            <BackButton
              style={{ marginTop: dynamicScale(-16, false, 0.5) }}
            ></BackButton>
            <View style={styles.firstTitleTextContainer}>
              <Text numberOfLines={1} style={styles.firstTitleText}>
                {dayString}
              </Text>
            </View>
          </View>
        )}

        <View style={styles.titleContainer}>
          <View style={styles.chevronContainer}>
            {/* "remove-outline" */}
            <IconButton
              icon={"chevron-back-outline"}
              size={24}
              onPress={previousHandler}
              color={GlobalStyles.colors.primaryGrayed}
            ></IconButton>
          </View>
          <View>
            <Text
              style={[
                styles.titleText,
                isLandscapePhone && styles.landScapetitleText,
              ]}
            >
              {" "}
              {titleStrings[toggleGraphEnum]}{" "}
            </Text>
          </View>
          <View style={styles.chevronContainer}>
            <IconButton
              icon={"chevron-forward-outline"}
              size={24}
              onPress={nextHandler}
              color={GlobalStyles.colors.primaryGrayed}
            ></IconButton>
          </View>
        </View>
        </View>
        {!isLargeScreen && (
          <View
            testID="filtered-pie-charts-divider"
            style={styles.shadow}
          ></View>
        )}
        {contents[toggleGraphEnum]}
        <View
          style={[
            styles.footerContainer,
            isLargeScreen
              ? { paddingTop: layout.space(3) }
              : styles.footerContainerPhone,
          ]}
        >
          <ActionRowStack
            showChevron={false}
            actions={
              addExpenseAction
                ? [addExpenseAction, backAction]
                : [backAction]
            }
          />
        </View>
      </ModalFrame>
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
  },
  modalFrame: {
    flex: 1,
  },
  firstTitleTextContainer: {
    flex: 5,
    paddingRight: dynamicScale(12, false, 0.5),
    justifyContent: "center",
    alignItems: "center",
  },
  firstTitleText: {
    fontSize: dynamicScale(20, false, 0.5),
    fontWeight: "bold",
    color: GlobalStyles.colors.textColor,
    textAlign: "center",
  },
  landscapeTitleContainer: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    paddingHorizontal: dynamicScale(80, false, 0.5),
    marginTop: dynamicScale(-24, true),
    backgroundColor: GlobalStyles.colors.backgroundColor,
  },
  firstTitleContainer: {
    marginVertical: "4%",
    flexDirection: "row",
    ...Platform.select({
      android: {
        justifyContent: "center",
      },
    }),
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
  titleContainer: {
    flexDirection: "row",
    justifyContent: "center",
  },
  titleText: {
    minWidth: 200,
    maxWidth: 200,
    textAlign: "center",
    fontSize: dynamicScale(22, false, 0.5),
    fontWeight: "bold",
    fontStyle: "italic",
    color: GlobalStyles.colors.gray700,
    marginLeft: "2%",
  },
  landScapetitleText: {
    marginTop: dynamicScale(30, true),
  },
  chevronContainer: {
    justifyContent: "center",
    alignItems: "center",
  },
  footerContainer: {
    paddingHorizontal: "5%",
    paddingBottom: dynamicScale(8, true),
  },
  footerContainerPhone: {
    backgroundColor: GlobalStyles.colors.backgroundColor,
  },
});
