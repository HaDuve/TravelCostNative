import { Pressable, StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import * as Localization from "expo-localization";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Line } from "react-native-svg";

import React, { useCallback, useContext, useMemo } from "react";
import { ExpensesContext } from "../../../store/expenses-context";
import {
  getDateMinusDays,
  toDayMonthString,
  toMonthString,
} from "../../../util/date";
import {
  expensesOfPeriod,
  isSamePeriodStart,
  periodAxisLabel,
  periodCardLabel,
} from "../../../util/period-cards";
import {
  formatCompactExpenseWithCurrency,
  formatExpenseWithCurrency,
  TITLE_SEPARATOR,
} from "../../../util/string";
import { GlobalStyles } from "../../../constants/styles";
import { Colors, Radius, scaled, Type } from "../../../constants/theme";
import PeriodBarChart, { type PeriodBar } from "../../charts/PeriodBarChart";
import RowCard, { rowPosition } from "../../UI/RowCard";

import Animated, { FadeIn } from "react-native-reanimated";
import PropTypes from "prop-types";
import { isForeground } from "../../../util/appState";
import { PRELOADED_DATA_POINTS } from "../../../confAppConstants";
import { i18n } from "../../../i18n/i18n";
import { calculateDailyAverage } from "../../../util/budget";
import { getPeriodBudget } from "../../../util/budget-free";
import { toExpenseNavigationDtos } from "../../../util/expense-navigation-dto";
import { SettingsContext } from "../../../store/settings-context";
import { getExpensesSumPeriod } from "../../../util/expense";
import { OrientationContext } from "../../../store/orientation-context";
import { useLayoutProfile } from "../../../store/layout-context";
import { usesLandscapeStatisticsRow } from "../../../util/layout";

const ROW_HEIGHT = scaled(52);

/**
 * Spending of the last periods: a bar chart with the budget as a line, and
 * below it the same periods as rows with their exact sums. A bar or a row
 * opens its period.
 */
const ExpenseGraph = ({
  periodName,
  longerPeriodNum,
  startingPoint,
  tripCtx,
  navigation,
  refreshControl,
  selectedPeriodStart = null as Date | null,
  onSelectPeriod = undefined as ((start: Date) => void) | undefined,
  header = undefined as React.ReactNode,
  topSpace = 0,
  title = "",
}) => {
  const { isPortrait } = useContext(OrientationContext);
  const layout = useLayoutProfile();
  const gutter = layout.space(3);
  const useSideBySideGraph = usesLandscapeStatisticsRow(layout, isPortrait);

  const expenseCtx = useContext(ExpensesContext);
  const { settings } = useContext(SettingsContext);
  const hideSpecial = settings.hideSpecialExpenses;
  const { tripCurrency, dailyBudget, totalBudget } = tripCtx;

  const graphConfig = useMemo(() => {
    if (!expenseCtx.expenses) {
      return {
        listExpenseSumBudgets: [],
        xAxis: "",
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
    let budget = 0;

    switch (periodName) {
      case "day":
        xAxis = "day";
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

    return { listExpenseSumBudgets, xAxis, budget };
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

  // What a bar above the budget looks like: orange while the average of the
  // period is still within the daily budget, red when that is over too.
  const overBudgetColor = useMemo(() => {
    if (!settings.trafficLightBudgetColors) {
      return GlobalStyles.colors.error300;
    }
    const averageDailySpending = calculateDailyAverage(
      periodName as "day" | "week" | "month" | "year" | "total",
      new Date(),
      expenseCtx.expenses || [],
      { startDate: tripCtx.startDate },
      hideSpecial,
    );
    return averageDailySpending <= (Number(dailyBudget) || 0)
      ? GlobalStyles.colors.accent500
      : GlobalStyles.colors.error300;
  }, [
    settings.trafficLightBudgetColors,
    periodName,
    expenseCtx.expenses,
    tripCtx.startDate,
    hideSpecial,
    dailyBudget,
  ]);

  const { listExpenseSumBudgets, xAxis, budget } = graphConfig;
  const hasBudget = Number.isFinite(budget) && budget > 0;

  const periods = useMemo(
    () =>
      listExpenseSumBudgets.map((item) => {
        const start = new Date(item[xAxis]);
        const label = periodCardLabel(periodName, start);
        return {
          key: start.toISOString(),
          start,
          label,
          // the opened screen has one line for the title and the sum
          shortLabel: periodName === "month" ? toMonthString(start) : label,
          sum: Number(item.expensesSum) || 0,
        };
      }),
    [listExpenseSumBudgets, periodName, xAxis],
  );
  type Period = (typeof periods)[number];

  const visibleExpenses = useCallback(
    (start: Date) =>
      toExpenseNavigationDtos(
        expensesOfPeriod(expenseCtx, periodName, start).filter(
          (expense) => !(hideSpecial && expense.isSpecialExpense),
        ),
      ),
    [expenseCtx, hideSpecial, periodName],
  );

  const openPeriod = useCallback(
    (period: Period) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (onSelectPeriod) {
        onSelectPeriod(period.start);
        return;
      }
      navigation.navigate("FilteredPieCharts", {
        expenses: visibleExpenses(period.start),
        dayString: `${period.shortLabel}${TITLE_SEPARATOR}${formatExpenseWithCurrency(
          period.sum,
          tripCurrency,
        )}`,
      });
    },
    [navigation, onSelectPeriod, tripCurrency, visibleExpenses],
  );

  const bars: PeriodBar[] = useMemo(
    () =>
      // the list starts with the running period, the chart ends with it
      [...periods].reverse().map((period, index, all) => ({
        key: period.key,
        label: periodAxisLabel(periodName, period.start),
        accessibilityLabel: `${period.label}, ${formatExpenseWithCurrency(
          period.sum,
          tripCurrency,
        )}${
          hasBudget && period.sum > budget ? `, ${i18n.t("trafficLightOverBudgetAndAverage")}` : ""
        }`,
        value: period.sum,
        isCurrent: index === all.length - 1,
      })),
    [budget, hasBudget, periodName, periods, tripCurrency],
  );

  const formatTick = useCallback(
    (value: number) =>
      value >= 10000
        ? formatCompactExpenseWithCurrency(
            value,
            tripCurrency,
            Localization.getLocales()[0]?.languageTag ?? "en",
          )
        : formatExpenseWithCurrency(value, tripCurrency),
    [tripCurrency],
  );

  if (!isForeground || !expenseCtx.expenses) {
    return <></>;
  }

  // Nothing spent in any of the periods: one sentence says more than an
  // empty plot above a column of dashes.
  const isEmpty = periods.every((period) => period.sum === 0);

  const selectedKey =
    onSelectPeriod && selectedPeriodStart
      ? (periods.find((period) =>
          isSamePeriodStart(period.start, selectedPeriodStart),
        )?.key ?? null)
      : null;

  const chartCard = (
    <View
      testID="expense-graph-chart-card"
      style={[styles.chartCard, { marginHorizontal: gutter }]}
    >
      <View style={styles.chartHeader}>
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          maxFontSizeMultiplier={1.3}
          style={styles.chartTitle}
        >
          {title}
        </Text>
        {hasBudget && !isEmpty && (
          <View style={styles.legend}>
            <Svg width={18} height={2}>
              <Line
                x1="0"
                y1="1"
                x2="18"
                y2="1"
                stroke={Colors.ink2}
                strokeWidth={1.5}
                strokeDasharray="6 4"
              />
            </Svg>
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
              style={styles.legendText}
            >
              {`${i18n.t("budget")} ${formatExpenseWithCurrency(
                budget,
                tripCurrency,
              )}`}
            </Text>
          </View>
        )}
      </View>
      {isEmpty ? (
        <View testID="expense-graph-empty" style={styles.empty}>
          <Ionicons
            name="bar-chart-outline"
            size={scaled(28)}
            color={Colors.ink4}
          />
          <Text style={styles.emptyText}>{i18n.t("noExpensesInPeriod")}</Text>
        </View>
      ) : (
        <PeriodBarChart
          testID="period-bar-chart"
          bars={bars}
          budget={hasBudget ? budget : 0}
          overBudgetColor={overBudgetColor}
          selectedKey={selectedKey}
          formatTick={formatTick}
          onPressBar={(key) => {
            const period = periods.find((candidate) => candidate.key === key);
            if (period) openPeriod(period);
          }}
        />
      )}
    </View>
  );

  const renderItem = ({ item, index }: { item: Period; index: number }) => {
    const isSelected = selectedKey === item.key;
    const isOver = hasBudget && item.sum > budget;

    return (
      <RowCard
        position={rowPosition(index, periods.length)}
        separatorInset={16}
      >
        <Pressable
          testID="period-row"
          accessibilityRole="button"
          accessibilityState={onSelectPeriod && { selected: isSelected }}
          style={({ pressed }) => [
            styles.row,
            isSelected && styles.rowSelected,
            pressed && styles.rowPressed,
          ]}
          onLongPress={() => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            navigation.navigate("FilteredExpenses", {
              expenses: visibleExpenses(item.start),
              dayString: item.shortLabel,
            });
          }}
          onPress={() => openPeriod(item)}
        >
          <Text
            numberOfLines={1}
            style={[styles.rowLabel, isSelected && styles.rowLabelSelected]}
          >
            {item.label}
          </Text>
          {isOver && (
            <View
              testID="period-row-over-budget"
              accessible
              accessibilityLabel={i18n.t("trafficLightOverBudgetAndAverage")}
              style={[styles.overMark, { backgroundColor: overBudgetColor }]}
            >
              <Ionicons name="arrow-up" size={scaled(11)} color={Colors.onBrand} />
            </View>
          )}
          <Text
            numberOfLines={1}
            style={[styles.rowAmount, item.sum === 0 && styles.rowAmountEmpty]}
          >
            {item.sum === 0
              ? "–"
              : formatExpenseWithCurrency(item.sum, tripCurrency)}
          </Text>
          {!onSelectPeriod && (
            <Ionicons
              name="chevron-forward"
              size={scaled(16)}
              color={Colors.ink4}
            />
          )}
        </Pressable>
      </RowCard>
    );
  };

  return (
    <Animated.View entering={FadeIn.duration(200)} style={styles.container}>
      {useSideBySideGraph && (
        <View
          style={[styles.sideChart, { paddingTop: topSpace }]}
          testID="expense-graph-side-chart"
        >
          {chartCard}
        </View>
      )}
      <Animated.FlatList
        style={styles.list}
        data={isEmpty ? [] : periods}
        renderItem={renderItem}
        keyExtractor={(item: Period) => item.key}
        refreshControl={refreshControl}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View
            testID="expense-graph-list-header"
            style={[styles.listHeader, { paddingTop: topSpace }]}
          >
            {header}
            {!useSideBySideGraph && chartCard}
          </View>
        }
        ListFooterComponent={<View style={styles.footer} />}
        initialNumToRender={20}
      />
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
  /** Scrolls with the list, above the chart. */
  header: PropTypes.node,
  /** Free room that leads what scrolls, below a pinned header. */
  topSpace: PropTypes.number,
  /** Names the chart: "Last 7 days". */
  title: PropTypes.string,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: "row",
  },
  sideChart: {
    flex: 1,
    justifyContent: "center",
  },
  list: {
    flex: 1,
  },
  listHeader: {
    gap: 12,
    paddingBottom: 12,
  },
  chartCard: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
  },
  chartHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 12,
  },
  chartTitle: {
    ...Type.headline,
    flexShrink: 1,
  },
  legend: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 0,
  },
  legendText: {
    ...Type.footnote,
    ...Type.numeric,
    color: Colors.ink2,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: ROW_HEIGHT,
    paddingLeft: 16,
    paddingRight: 12,
    backgroundColor: Colors.surface,
  },
  rowPressed: {
    backgroundColor: Colors.sunken,
  },
  rowSelected: {
    backgroundColor: Colors.tint,
  },
  rowLabel: {
    ...Type.callout,
    flex: 1,
  },
  rowLabelSelected: {
    fontWeight: "600",
  },
  overMark: {
    width: scaled(18),
    height: scaled(18),
    borderRadius: scaled(9),
    alignItems: "center",
    justifyContent: "center",
  },
  rowAmount: {
    ...Type.calloutStrong,
    ...Type.numeric,
  },
  rowAmountEmpty: {
    color: Colors.ink4,
    fontWeight: "400",
  },
  empty: {
    alignItems: "center",
    gap: 10,
    paddingTop: 20,
    paddingBottom: 24,
    paddingHorizontal: 12,
  },
  emptyText: {
    ...Type.subhead,
    color: Colors.ink2,
    textAlign: "center",
  },
  footer: {
    height: 32,
  },
});
