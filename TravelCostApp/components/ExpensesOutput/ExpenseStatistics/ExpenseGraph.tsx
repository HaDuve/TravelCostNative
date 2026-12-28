import { StyleSheet, Text, View, Pressable } from "react-native";
import * as Haptics from "expo-haptics";

import React, { useContext, useMemo } from "react";
import { ExpensesContext } from "../../../store/expenses-context";
import {
  getDateMinusDays,
  getPreviousMondayDate,
  toDayMonthString,
  toDayMonthString2,
  toMonthString,
} from "../../../util/date";
import { formatExpenseWithCurrency } from "../../../util/string";
import { GlobalStyles } from "../../../constants/styles";
import ExpenseChart from "../../ExpensesOverview/ExpenseChart";

import { i18n } from "../../../i18n/i18n";

import Animated, { FadeInRight, FadeOutLeft } from "react-native-reanimated";
import PropTypes from "prop-types";
import { isForeground } from "../../../util/appState";
import {
  MAX_JS_NUMBER,
  PRELOADED_DATA_POINTS,
} from "../../../confAppConstants";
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
        renderItem: () => null,
      };
    }

    const today = new Date();
    const listExpenseSumBudgets = [];
    const lastDays = PRELOADED_DATA_POINTS + longerPeriodNum;
    const lastWeeks = PRELOADED_DATA_POINTS + longerPeriodNum;
    const lastMonths = PRELOADED_DATA_POINTS + longerPeriodNum;
    const lastYears = PRELOADED_DATA_POINTS + longerPeriodNum;
    const totalBudgetNumber = Number(totalBudget) ?? MAX_JS_NUMBER;

    let xAxis = "";
    let yAxis = "";
    let budget = 0;
    let renderItem: (itemData: { item: any }) => JSX.Element | null = () =>
      null;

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
        renderItem = ({ item }) => {
          let dayString = "";
          if (
            (item.day instanceof Date
              ? item.day.toDateString()
              : item.day.toString()) ===
            (() => {
              const date = getDateMinusDays(today, 1);
              return date instanceof Date
                ? date.toDateString()
                : date.toJSDate().toDateString();
            })()
          ) {
            dayString = i18n.t("yesterday");
          } else if (
            (item.day instanceof Date
              ? item.day.toDateString()
              : item.day.toString()) === new Date().toDateString()
          ) {
            dayString = i18n.t("today");
          } else {
            dayString = toDayMonthString(item.day);
          }
          const titleStringFilteredPieCharts = `${dayString} - ${formatExpenseWithCurrency(
            item.expensesSum,
            tripCurrency
          )}`;
          const debt = item.expensesSum > item.dailyBudget;
          const colorCoding = !debt ? styles.green : styles.red;
          const emptyValue = item.expensesSum === 0;
          const expenseString = emptyValue
            ? ""
            : formatExpenseWithCurrency(item.expensesSum, tripCurrency);
          return (
            <Pressable
              style={({ pressed }) => [
                styles.categoryCard,
                tabletCards?.periodCard,
                pressed && GlobalStyles.pressedWithShadow,
              ]}
              onLongPress={() => {
                Haptics.notificationAsync(
                  Haptics.NotificationFeedbackType.Success
                );
                const filteredExpenses = expenseCtx
                  .getSpecificDayExpenses(new Date(item.day))
                  .filter(
                    (item) =>
                      !item.isSpecialExpense ||
                      (item.isSpecialExpense && !hideSpecial)
                  );
                // if (!filteredExpenses || filteredExpenses?.length === 0) return;

                navigation.navigate("FilteredExpenses", {
                  expenses: toExpenseNavigationDtos(filteredExpenses),
                  dayString: dayString,
                });
              }}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                const filteredExpenses = expenseCtx
                  .getSpecificDayExpenses(new Date(item.day))
                  .filter(
                    (item) =>
                      !item.isSpecialExpense ||
                      (item.isSpecialExpense && !hideSpecial)
                  );
                // if (!filteredExpenses || filteredExpenses?.length === 0) return;
                navigation.navigate("FilteredPieCharts", {
                  expenses: toExpenseNavigationDtos(filteredExpenses),
                  dayString: titleStringFilteredPieCharts,
                });
              }}
            >
              <Animated.View
                entering={FadeInRight}
                exiting={FadeOutLeft}
                style={[styles.itemContainer, tabletCards?.periodCardContent]}
              >
                <Text style={styles.text1}>{dayString}</Text>
                <Text style={[styles.text1, colorCoding]}>
                  {expenseString}
                  {emptyValue ? "-" : ""}
                </Text>
              </Animated.View>
            </Pressable>
          );
        };
        break;
      case "week":
        xAxis = "firstDay";
        yAxis = "expensesSum";

        for (let i = startingPoint; i < lastWeeks; i++) {
          const { firstDay, lastDay, weeklyExpenses } =
            expenseCtx.getWeeklyExpenses(i);
          const expensesSum = getExpensesSumPeriod(weeklyExpenses, hideSpecial);
          let weeklyBudget = Number(dailyBudget) * 7;
          if (weeklyBudget > totalBudgetNumber) weeklyBudget = totalBudgetNumber;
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
        renderItem = ({ item }) => {
          let weekString = "";
          if (
            (item.firstDay instanceof Date
              ? item.firstDay.toDateString()
              : item.firstDay.toString()) ===
            (() => {
              const date = getPreviousMondayDate(getDateMinusDays(today, 7));
              return date instanceof Date
                ? date.toDateString()
                : date.toJSDate().toDateString();
            })()
          ) {
            weekString = i18n.t("lastWeek");
          } else if (
            (item.firstDay instanceof Date
              ? item.firstDay.toDateString()
              : item.firstDay.toString()) ===
            (() => {
              const date = getPreviousMondayDate(new Date());
              return date instanceof Date
                ? date.toDateString()
                : date.toJSDate().toDateString();
            })()
          ) {
            weekString = i18n.t("thisWeek");
          } else {
            weekString = toDayMonthString2(item.firstDay, item.lastDay);
          }
          const titleStringFilteredPieCharts = `${weekString} - ${formatExpenseWithCurrency(
            item.expensesSum,
            tripCurrency
          )}`;
          const debt = item.expensesSum > item.weeklyBudget;
          const colorCoding = !debt ? styles.green : styles.red;
          const emptyValue = item.expensesSum === 0;
          const expenseString = emptyValue
            ? ""
            : formatExpenseWithCurrency(item.expensesSum, tripCurrency);
          return (
            <Pressable
              style={({ pressed }) => [
                styles.categoryCard,
                tabletCards?.periodCard,
                pressed && GlobalStyles.pressedWithShadow,
              ]}
              onLongPress={() => {
                Haptics.notificationAsync(
                  Haptics.NotificationFeedbackType.Success
                );
                const filteredExpenses = expenseCtx
                  .getSpecificWeekExpenses(new Date(item.firstDay))
                  .filter(
                    (item) =>
                      !item.isSpecialExpense ||
                      (item.isSpecialExpense && !hideSpecial)
                  );
                // if (!filteredExpenses || filteredExpenses?.length === 0) return;
                navigation.navigate("FilteredExpenses", {
                  expenses: toExpenseNavigationDtos(filteredExpenses),
                  dayString: weekString,
                });
              }}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                const filteredExpenses = expenseCtx
                  .getSpecificWeekExpenses(new Date(item.firstDay))
                  .filter(
                    (item) =>
                      !item.isSpecialExpense ||
                      (item.isSpecialExpense && !hideSpecial)
                  );
                // if (!filteredExpenses || filteredExpenses?.length === 0) return;
                navigation.navigate("FilteredPieCharts", {
                  expenses: toExpenseNavigationDtos(filteredExpenses),
                  dayString: titleStringFilteredPieCharts,
                });
              }}
            >
              <Animated.View
                entering={FadeInRight}
                exiting={FadeOutLeft}
                style={[styles.itemContainer, tabletCards?.periodCardContent]}
              >
                <Text style={styles.text1}>{weekString}</Text>
                <Text style={[styles.text1, colorCoding]}>
                  {expenseString}
                  {emptyValue ? "-" : ""}
                </Text>
              </Animated.View>
            </Pressable>
          );
        };
        break;
      case "month":
        xAxis = "firstDay";
        yAxis = "expensesSum";

        for (let i = startingPoint; i < lastMonths; i++) {
          const { firstDay, lastDay, monthlyExpenses } =
            expenseCtx.getMonthlyExpenses(i);
          const expensesSum = getExpensesSumPeriod(monthlyExpenses, hideSpecial);
          let monthlyBudget = Number(dailyBudget) * 30;
          if (monthlyBudget > totalBudgetNumber)
            monthlyBudget = totalBudgetNumber;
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
        renderItem = ({ item }) => {
          const month = toMonthString(item.firstDay);
          const titleStringFilteredPieCharts = `${month} - ${formatExpenseWithCurrency(
            item.expensesSum,
            tripCurrency
          )}`;
          const debt = item.expensesSum > item.monthlyBudget;
          const colorCoding = !debt ? styles.green : styles.red;

          const emptyValue = item.expensesSum === 0;
          const expenseString = emptyValue
            ? ""
            : formatExpenseWithCurrency(item.expensesSum, tripCurrency);

          return (
            <Pressable
              style={({ pressed }) => [
                styles.categoryCard,
                tabletCards?.periodCard,
                pressed && GlobalStyles.pressedWithShadow,
              ]}
              onLongPress={() => {
                Haptics.notificationAsync(
                  Haptics.NotificationFeedbackType.Success
                );
                const filteredExpenses = expenseCtx
                  .getSpecificMonthExpenses(new Date(item.firstDay))
                  .filter(
                    (item) =>
                      !item.isSpecialExpense ||
                      (item.isSpecialExpense && !hideSpecial)
                  );
                // if (!filteredExpenses || filteredExpenses?.length === 0) return;
                navigation.navigate("FilteredExpenses", {
                  expenses: toExpenseNavigationDtos(filteredExpenses),
                  dayString: month,
                });
              }}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                const filteredExpenses = expenseCtx
                  .getSpecificMonthExpenses(new Date(item.firstDay))
                  .filter(
                    (item) =>
                      !item.isSpecialExpense ||
                      (item.isSpecialExpense && !hideSpecial)
                  );
                // if (!filteredExpenses || filteredExpenses?.length === 0) return;
                navigation.navigate("FilteredPieCharts", {
                  expenses: toExpenseNavigationDtos(filteredExpenses),
                  dayString: titleStringFilteredPieCharts,
                });
              }}
            >
              <Animated.View
                entering={FadeInRight}
                exiting={FadeOutLeft}
                style={[styles.itemContainer, tabletCards?.periodCardContent]}
              >
                <Text style={styles.text1}>
                  {month} {item.firstDay.getFullYear()}
                </Text>
                <Text style={[styles.text1, colorCoding]}>
                  {expenseString}
                  {emptyValue ? "-" : ""}
                </Text>
              </Animated.View>
            </Pressable>
          );
        };
        break;

      case "total":
      case "year":
        xAxis = "firstDay";
        yAxis = "expensesSum";

        for (let i = startingPoint; i < lastYears; i++) {
          const { firstDay, lastDay, yearlyExpenses } =
            expenseCtx.getYearlyExpenses(i);
          const expensesSum = getExpensesSumPeriod(yearlyExpenses, hideSpecial);
          let yearlyBudget = Number(dailyBudget) * 365;
          if (yearlyBudget > totalBudgetNumber)
            yearlyBudget = totalBudgetNumber;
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
        renderItem = ({ item }) => {
          const yearString = item.firstDay.getFullYear();
          const titleStringFilteredPieCharts = `${yearString} - ${formatExpenseWithCurrency(
            item.expensesSum,
            tripCurrency
          )}`;
          const debt = item.expensesSum > item.yearlyBudget;
          const colorCoding = !debt ? styles.green : styles.red;

          const emptyValue = item.expensesSum === 0;
          const expenseString = emptyValue
            ? ""
            : formatExpenseWithCurrency(item.expensesSum, tripCurrency);

          return (
            <Pressable
              style={({ pressed }) => [
                styles.categoryCard,
                tabletCards?.periodCard,
                pressed && GlobalStyles.pressedWithShadow,
              ]}
              onLongPress={() => {
                Haptics.notificationAsync(
                  Haptics.NotificationFeedbackType.Success
                );
                const filteredExpenses = expenseCtx
                  .getSpecificYearExpenses(new Date(item.firstDay))
                  .filter(
                    (item) =>
                      !item.isSpecialExpense ||
                      (item.isSpecialExpense && !hideSpecial)
                  );
                // if (!filteredExpenses || filteredExpenses?.length === 0) return;
                navigation.navigate("FilteredExpenses", {
                  expenses: toExpenseNavigationDtos(filteredExpenses),
                  dayString: yearString,
                });
              }}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                const filteredExpenses = expenseCtx
                  .getSpecificYearExpenses(new Date(item.firstDay))
                  .filter(
                    (item) =>
                      !item.isSpecialExpense ||
                      (item.isSpecialExpense && !hideSpecial)
                  );
                // if (!filteredExpenses || filteredExpenses?.length === 0) return;
                navigation.navigate("FilteredPieCharts", {
                  expenses: toExpenseNavigationDtos(filteredExpenses),
                  dayString: titleStringFilteredPieCharts,
                });
              }}
            >
              <Animated.View
                entering={FadeInRight}
                exiting={FadeOutLeft}
                style={[styles.itemContainer, tabletCards?.periodCardContent]}
              >
                <Text style={styles.text1}>{yearString}</Text>
                <Text style={[styles.text1, colorCoding]}>
                  {expenseString}
                  {emptyValue ? "-" : ""}
                </Text>
              </Animated.View>
            </Pressable>
          );
        };
        break;
      default:
        break;
    }

    return { listExpenseSumBudgets, xAxis, yAxis, budget, renderItem };
  }, [
    dailyBudget,
    expenseCtx,
    hideSpecial,
    longerPeriodNum,
    navigation,
    periodName,
    startingPoint,
    tabletCards,
    totalBudget,
    tripCurrency,
  ]);

  if (!isForeground || !expenseCtx.expenses) {
    return <></>;
  }

  const { listExpenseSumBudgets, xAxis, yAxis, budget, renderItem } =
    graphConfig;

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
