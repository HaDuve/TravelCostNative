import { StyleSheet, Text, View, Pressable } from "react-native";
import * as Haptics from "expo-haptics";

import React, { useContext, useMemo } from "react";
import { ExpensesContext } from "../../../store/expenses-context";
import {
  getDateMinusDays,
  toDayMonthString,
  toMonthString,
} from "../../../util/date";
import {
  expensesOfPeriod,
  isSamePeriodStart,
  periodCardLabel,
} from "../../../util/period-cards";
import { formatExpenseWithCurrency } from "../../../util/string";
import { GlobalStyles } from "../../../constants/styles";
import ExpenseChart from "../../ExpensesOverview/ExpenseChart";

import Animated, { FadeInRight, FadeOutLeft } from "react-native-reanimated";
import PropTypes from "prop-types";
import { isForeground } from "../../../util/appState";
import { PRELOADED_DATA_POINTS } from "../../../confAppConstants";
import { getPeriodBudget } from "../../../util/budget-free";
import { toExpenseNavigationDtos } from "../../../util/expense-navigation-dto";
import { SettingsContext } from "../../../store/settings-context";
import { getExpensesSumPeriod } from "../../../util/expense";
import { dynamicScale } from "../../../util/scalingUtil";
import { OrientationContext } from "../../../store/orientation-context";
import { useLayoutProfile } from "../../../store/layout-context";
import { usesLandscapeStatisticsRow } from "../../../util/layout";
import { shadowRegressionStyles } from "../../../styles/shadow-regression-styles";
import { statisticsCardTokens } from "../../../styles/statistics-card-tokens";

const ExpenseGraph = ({
  periodName,
  longerPeriodNum,
  startingPoint,
  tripCtx,
  navigation,
  refreshControl,
  selectedPeriodStart = null as Date | null,
  onSelectPeriod = undefined as ((start: Date) => void) | undefined,
}) => {
  const { isPortrait } = useContext(OrientationContext);
  const layout = useLayoutProfile();
  const useSideBySideGraph = usesLandscapeStatisticsRow(layout, isPortrait);
  const tabletCards = useMemo(() => statisticsCardTokens(layout), [layout]);
  const rowOffset = tabletCards?.periodCardOffset ?? dynamicScale(52, true);

  const expenseCtx = useContext(ExpensesContext);
  const { settings } = useContext(SettingsContext);
  const hideSpecial = settings.hideSpecialExpenses;
  const { tripCurrency, dailyBudget, totalBudget } = tripCtx;

  const graphConfig = useMemo(() => {
    if (!expenseCtx.expenses) {
      return {
        listExpenseSumBudgets: [],
        xAxis: "",
        yAxis: "",
        budget: 0,
      };
    }

    const today = new Date();
    const listExpenseSumBudgets = [];
    const lastDays = PRELOADED_DATA_POINTS + longerPeriodNum;
    const lastWeeks = PRELOADED_DATA_POINTS + longerPeriodNum;
    const lastMonths = PRELOADED_DATA_POINTS + longerPeriodNum;
    const lastYears = PRELOADED_DATA_POINTS + longerPeriodNum;
    const trip = { dailyBudget, totalBudget };

    let xAxis = "";
    let yAxis = "";
    let budget = 0;

    switch (periodName) {
      case "day":
        xAxis = "day";
        yAxis = "expensesSum";
        for (let i = startingPoint; i < lastDays; i++) {
          const day = getDateMinusDays(today, i);
          const dayExpenses = expenseCtx.getDailyExpenses(i);
          const expensesSum = getExpensesSumPeriod(dayExpenses, hideSpecial);
          const formattedDay = toDayMonthString(day);
          const formattedSum = formatExpenseWithCurrency(
            expensesSum,
            tripCurrency
          );
          const label = `${formattedDay} - ${formattedSum}`;
          budget = Number(dailyBudget);
          const obj = { day, expensesSum, dailyBudget, label };
          listExpenseSumBudgets.push(obj);
        }
        break;
      case "week":
        xAxis = "firstDay";
        yAxis = "expensesSum";

        for (let i = startingPoint; i < lastWeeks; i++) {
          const { firstDay, lastDay, weeklyExpenses } =
            expenseCtx.getWeeklyExpenses(i);
          const expensesSum = getExpensesSumPeriod(weeklyExpenses, hideSpecial);
          const weeklyBudget = getPeriodBudget(trip, "week");
          const formattedDay = toDayMonthString(firstDay);
          const formattedSum = formatExpenseWithCurrency(
            expensesSum,
            tripCurrency
          );
          const label = `${formattedDay} - ${formattedSum}`;
          budget = weeklyBudget;
          const obj = { firstDay, lastDay, expensesSum, weeklyBudget, label };
          listExpenseSumBudgets.push(obj);
        }
        break;
      case "month":
        xAxis = "firstDay";
        yAxis = "expensesSum";

        for (let i = startingPoint; i < lastMonths; i++) {
          const { firstDay, lastDay, monthlyExpenses } =
            expenseCtx.getMonthlyExpenses(i);
          const expensesSum = getExpensesSumPeriod(monthlyExpenses, hideSpecial);
          const monthlyBudget = getPeriodBudget(trip, "month");
          const formattedDay = toDayMonthString(firstDay);
          const formattedSum = formatExpenseWithCurrency(
            expensesSum,
            tripCurrency
          );
          const label = `${formattedDay} - ${formattedSum}`;
          budget = monthlyBudget;
          const obj = { firstDay, lastDay, expensesSum, monthlyBudget, label };
          listExpenseSumBudgets.push(obj);
        }
        break;

      case "total":
      case "year":
        xAxis = "firstDay";
        yAxis = "expensesSum";

        for (let i = startingPoint; i < lastYears; i++) {
          const { firstDay, lastDay, yearlyExpenses } =
            expenseCtx.getYearlyExpenses(i);
          const expensesSum = getExpensesSumPeriod(yearlyExpenses, hideSpecial);
          const yearlyBudget = getPeriodBudget(trip, "year");
          const formattedDay = toDayMonthString(firstDay);
          const formattedSum = formatExpenseWithCurrency(
            expensesSum,
            tripCurrency
          );
          const label = `${formattedDay} - ${formattedSum}`;
          budget = yearlyBudget;
          const obj = { firstDay, lastDay, expensesSum, yearlyBudget, label };
          listExpenseSumBudgets.push(obj);
        }
        break;
      default:
        break;
    }

    return { listExpenseSumBudgets, xAxis, yAxis, budget };
  }, [
    dailyBudget,
    expenseCtx,
    hideSpecial,
    longerPeriodNum,
    periodName,
    startingPoint,
    totalBudget,
    tripCurrency,
  ]);

  if (!isForeground || !expenseCtx.expenses) {
    return <></>;
  }

  const { listExpenseSumBudgets, xAxis, yAxis, budget } = graphConfig;

  const renderItem = ({ item }) => {
    const start = new Date(item[xAxis]);
    const label = periodCardLabel(periodName, start);
    // the opened screen has one line for the title and the sum
    const shortLabel = periodName === "month" ? toMonthString(start) : label;
    const sum = item.expensesSum;
    const isSelected =
      !!onSelectPeriod && isSamePeriodStart(start, selectedPeriodStart);
    const visibleExpenses = () =>
      toExpenseNavigationDtos(
        expensesOfPeriod(expenseCtx, periodName, start).filter(
          (expense) => !(hideSpecial && expense.isSpecialExpense)
        )
      );

    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={onSelectPeriod && { selected: isSelected }}
        style={({ pressed }) => [
          styles.categoryCard,
          tabletCards?.periodCard,
          isSelected && styles.selectedCard,
          pressed && GlobalStyles.pressedWithShadow,
        ]}
        onLongPress={() => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          navigation.navigate("FilteredExpenses", {
            expenses: visibleExpenses(),
            dayString: shortLabel,
          });
        }}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          if (onSelectPeriod) {
            onSelectPeriod(start);
            return;
          }
          navigation.navigate("FilteredPieCharts", {
            expenses: visibleExpenses(),
            dayString: `${shortLabel} - ${formatExpenseWithCurrency(
              sum,
              tripCurrency
            )}`,
          });
        }}
      >
        <Animated.View
          entering={FadeInRight}
          exiting={FadeOutLeft}
          style={[styles.itemContainer, tabletCards?.periodCardContent]}
        >
          <Text style={[styles.text1, isSelected && styles.selectedText]}>
            {label}
          </Text>
          <Text
            style={[
              styles.text1,
              isSelected && styles.selectedText,
              sum > budget ? styles.red : styles.green,
            ]}
          >
            {sum === 0 ? "-" : formatExpenseWithCurrency(sum, tripCurrency)}
          </Text>
        </Animated.View>
      </Pressable>
    );
  };

  return (
    <Animated.View
      entering={FadeInRight}
      exiting={FadeOutLeft}
      style={styles.container}
    >
      <Animated.View
        entering={FadeInRight.duration(500)}
        exiting={FadeOutLeft.duration(500)}
        style={styles.listContainer}
      >
        {useSideBySideGraph && (
          <View style={styles.graphContainer} testID="expense-graph-side-chart">
            <ExpenseChart
              inputData={listExpenseSumBudgets}
              xAxis={xAxis}
              yAxis={yAxis}
              budget={budget}
              currency={tripCurrency}
              periodType={periodName}
            ></ExpenseChart>
          </View>
        )}
        <Animated.FlatList
          entering={FadeInRight.duration(500)}
          exiting={FadeOutLeft.duration(500)}
          data={listExpenseSumBudgets}
          renderItem={renderItem}
          refreshControl={refreshControl}
          ListHeaderComponent={
            <View
              style={[
                styles.graphContainer,
                useSideBySideGraph && styles.landscapeGraphContainer,
                tabletCards?.barChart,
              ]}
            >
              {!useSideBySideGraph && (
                <ExpenseChart
                  inputData={listExpenseSumBudgets}
                  xAxis={xAxis}
                  yAxis={yAxis}
                  budget={budget}
                  currency={tripCurrency}
                  periodType={periodName}
                ></ExpenseChart>
              )}
            </View>
          }
          ListFooterComponent={
            <View style={{ height: dynamicScale(200, true) }}></View>
          }
          removeClippedSubviews={true}
          // maxToRenderPerBatch={7}
          updateCellsBatchingPeriod={300}
          initialNumToRender={20}
          maxToRenderPerBatch={20}
          // windowSize={7}
          getItemLayout={(data, index) => ({
            length: rowOffset,
            offset: rowOffset * index,
            index,
          })}
        ></Animated.FlatList>
      </Animated.View>
    </Animated.View>
  );
};

export default React.memo(ExpenseGraph);

ExpenseGraph.propTypes = {
  navigation: PropTypes.object,
  expenses: PropTypes.array,
  periodName: PropTypes.string,
  periodRangeNumber: PropTypes.number,
  expenseCtx: PropTypes.object,
  tripCtx: PropTypes.object,
  longerPeriodNum: PropTypes.number,
  setLongerPeriodNum: PropTypes.func,
  startingPoint: PropTypes.number,
  setStartingPoint: PropTypes.func,
  refreshControl: PropTypes.element,
  selectedPeriodStart: PropTypes.instanceOf(Date),
  /** Set when the screen shows the picked period itself. Without it, a card opens the period. */
  onSelectPeriod: PropTypes.func,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    // marginTop: 60,
    // paddingTop: 60,
  },
  graphContainer: {
    minHeight: dynamicScale(158, true),
    paddingTop: dynamicScale(45, true),
    marginTop: dynamicScale(8, true),
    paddingBottom: dynamicScale(15, true),
    marginBottom: dynamicScale(15, true),
  },
  landscapeGraphContainer: {
    minHeight: 0,
    paddingTop: 0,
    marginTop: 0,
    paddingBottom: 0,
  },
  flatButtonContainer: {
    marginBottom: dynamicScale(-30, true),
  },
  landscapeFlatButton: {
    marginTop: dynamicScale(48, true),
    // marginBottom: dynamicScale(20, true),
  },
  listContainer: {
    flex: 1,
    flexDirection: "row",
  },
  categoryCard: {
    ...shadowRegressionStyles.expenseGraphCategoryCard,
  },

  selectedCard: {
    borderColor: GlobalStyles.colors.primary500,
  },
  selectedText: {
    fontWeight: "600",
  },
  itemContainer: {
    paddingVertical: dynamicScale(4, true),
    paddingHorizontal: dynamicScale(24),
    marginHorizontal: dynamicScale(4),
    borderRadius: dynamicScale(10, false, 0.5),
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: GlobalStyles.colors.backgroundColor,
  },
  text1: {
    fontSize: dynamicScale(20, false, 0.5),
    color: GlobalStyles.colors.textColor,
    fontWeight: "300",
  },
  green: {
    color: GlobalStyles.colors.primary500,
  },
  red: {
    color: GlobalStyles.colors.error300,
  },
});
